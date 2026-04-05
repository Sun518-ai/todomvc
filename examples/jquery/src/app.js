/*global jQuery, Handlebars, Router */
jQuery(function ($) {
    'use strict';

    Handlebars.registerHelper('eq', function (a, b, options) {
        return a === b ? options.fn(this) : options.inverse(this);
    });

    var i18n = {
        en: {
            title: 'todos',
            placeholder: 'What needs to be done?',
            markAllComplete: 'Mark all as complete',
            itemLeft: 'item left',
            filterAll: 'All',
            filterActive: 'Active',
            filterCompleted: 'Completed',
            clearCompleted: 'Clear completed',
            doubleClickEdit: 'Double-click to edit a todo'
        },
        zh: {
            title: '待办事项',
            placeholder: '需要做什么？',
            markAllComplete: '标记全部完成',
            itemLeft: '还剩 1 项',
            itemLeftPlural: '还剩多项',
            filterAll: '全部',
            filterActive: '进行中',
            filterCompleted: '已完成',
            clearCompleted: '清除已完成',
            doubleClickEdit: '双击编辑待办事项'
        }
    };

    function getLang() {
        return localStorage.getItem('todomvc-lang') || 'en';
    }

    function t(key) {
        var lang = getLang();
        return i18n[lang][key] || i18n.en[key] || key;
    }

    var util = {
        uuid: function () {
            /*jshint bitwise:false */
            var i, random;
            var uuid = '';

            for (i = 0; i < 32; i++) {
                random = Math.random() * 16 | 0;
                if (i === 8 || i === 12 || i === 16 || i === 20) {
                    uuid += '-';
                }
                uuid += (i === 12 ? 4 : (i === 16 ? (random & 3 | 8) : random)).toString(16);
            }

            return uuid;
        },
        pluralize: function (count, word) {
            return count === 1 ? word : word + 's';
        },
        store: function (namespace, data) {
            return [];
        }
    };

    var App = {
        ENTER_KEY: 13,
        ESCAPE_KEY: 27,
        init: function () {
            this.todos = util.store('todos-jquery');
            this.todoTemplate = Handlebars.compile($('#todo-template').html());
            this.footerTemplate = Handlebars.compile($('#footer-template').html());
            this.bindEvents();

            // Initialize language
            var savedLang = getLang();
            $('#lang-switch').val(savedLang);

            new Router({
                '/:filter': function (filter) {
                    this.filter = filter;
                    this.render();
                }.bind(this)
            }).init('/all');

            var dummyNodeToNotifyAppIsReady = document.createElement('div');
            dummyNodeToNotifyAppIsReady.id = 'appIsReady';
            document.body.appendChild(dummyNodeToNotifyAppIsReady);
        },
        bindEvents: function () {
            $('#new-todo').on('keyup', this.create.bind(this));
            $('#toggle-all').on('change', this.toggleAll.bind(this));
            $('#footer').on('click', '.clear-completed', this.destroyCompleted.bind(this));
            $('#lang-switch').on('change', this.changeLang.bind(this));
            $('#todo-list')
                .on('change', '.toggle', this.toggle.bind(this))
                .on('dblclick', 'label', this.edit.bind(this))
                .on('keyup', '.edit', this.editKeyup.bind(this))
                .on('focusout', '.edit', this.update.bind(this))
                .on('click', '.destroy', this.destroy.bind(this));
        },
        changeLang: function (e) {
            var lang = $(e.target).val();
            localStorage.setItem('todomvc-lang', lang);
            this.render();
        },
        render: function () {
            var todos = this.getFilteredTodos();
            $('#todo-list').html(this.todoTemplate(todos));
            $('#main').toggle(todos.length > 0);
            $('#toggle-all').prop('checked', this.getActiveTodos().length === 0);
            this.renderFooter();
            this.renderI18n();
            $('#new-todo').focus();
            util.store('todos-jquery', this.todos);
        },
        renderI18n: function () {
            var lang = getLang();
            var tr = i18n[lang];

            // Update header
            $('#header h1').text(tr.title);
            $('#new-todo').attr('placeholder', tr.placeholder);
            $('#toggle-all-label').text(tr.markAllComplete);
            $('label[for="toggle-all"]').text(tr.markAllComplete);

            // Update footer info
            $('#info p:first').text(tr.doubleClickEdit);
        },
        renderFooter: function () {
            var todoCount = this.todos.length;
            var activeTodoCount = this.getActiveTodos().length;
            var lang = getLang();
            var tr = i18n[lang];
            var itemLeftText = activeTodoCount === 1 ? tr.itemLeft : (tr.itemLeftPlural || tr.itemLeft);

            var template = this.footerTemplate({
                activeTodoCount: activeTodoCount,
                activeTodoWord: itemLeftText,
                completedTodos: todoCount - activeTodoCount,
                filter: this.filter
            });

            $('#footer').toggle(todoCount > 0).html(template);

            // Update filter labels after template render
            var $filters = $('#filters a');
            $filters.filter('[href*="all"]').text(tr.filterAll);
            $filters.filter('[href*="active"]').text(tr.filterActive);
            $filters.filter('[href*="completed"]').text(tr.filterCompleted);
            $('.clear-completed').text(tr.clearCompleted);
        },
        toggleAll: function (e) {
            var isChecked = $(e.target).prop('checked');

            this.todos.forEach(function (todo) {
                todo.completed = isChecked;
            });

            this.render();
        },
        getActiveTodos: function () {
            return this.todos.filter(function (todo) {
                return !todo.completed;
            });
        },
        getCompletedTodos: function () {
            return this.todos.filter(function (todo) {
                return todo.completed;
            });
        },
        getFilteredTodos: function () {
            if (this.filter === 'active') {
                return this.getActiveTodos();
            }

            if (this.filter === 'completed') {
                return this.getCompletedTodos();
            }

            return this.todos;
        },
        destroyCompleted: function () {
            this.todos = this.getActiveTodos();
            this.filter = 'all';
            this.render();
        },
        // accepts an element from inside the `.item` div and
        // returns the corresponding index in the `todos` array
        indexFromEl: function (el) {
            var id = $(el).closest('li').data('id');
            var todos = this.todos;
            var i = todos.length;

            while (i--) {
                if (todos[i].id === id) {
                    return i;
                }
            }
        },
        create: function (e) {
            var $input = $(e.target);
            var val = $.trim($input.val());

            if (e.which !== this.ENTER_KEY || !val) {
                return;
            }

            this.todos.push({
                id: util.uuid(),
                title: val,
                completed: false
            });

            $input.val('');

            this.render();
        },
        toggle: function (e) {
            var i = this.indexFromEl(e.target);
            this.todos[i].completed = !this.todos[i].completed;
            this.render();
        },
        edit: function (e) {
            var $input = $(e.target).closest('li').addClass('editing').find('.edit');
            const title = $(e.target).text();
            $input.trigger("focus").val("").val(title);
        },
        editKeyup: function (e) {
            if (e.which === this.ENTER_KEY) {
                e.target.blur();
            }

            if (e.which === this.ESCAPE_KEY) {
                $(e.target).data('abort', true).blur();
            }
        },
        update: function (e) {
            var el = e.target;
            var $el = $(el);
            var val = $el.val().trim();

            if (!val) {
                this.destroy(e);
                return;
            }

            if ($el.data('abort')) {
                $el.data('abort', false);
            } else {
                this.todos[this.indexFromEl(el)].title = val;
            }

            this.render();
        },
        destroy: function (e) {
            this.todos.splice(this.indexFromEl(e.target), 1);
            this.render();
        }
    };

    window.app = App;
    window.app.init();
});
