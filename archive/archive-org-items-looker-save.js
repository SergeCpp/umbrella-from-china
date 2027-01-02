/* Controls */

const input_ids =
  [  'collections',      'creators',    'subjects',       'title', 'description',
   'downloads-min', 'downloads-max',   'month-min',   'month-max',    'week-min', 'week-max',
    'archived-min',  'archived-max', 'created-min', 'created-max',    'favs-min', 'favs-max',
       'only-prev',     'only-curr'];

const input_els = {}; // [id] = element;

// Initialization

function init_controls() {
  input_ids.forEach(id => {
    const input = input_els[id];
    if  (!input)  return;

    input.oninput = () => tab_input_changed(input);

    input.onkeyup = event => {
      if (event.key === 'Enter') tab_action();
    };
  });

  const button = document.getElementById('process-filter');
  if   (button) {
    button.onclick = tab_action;

    button.onkeyup = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        button.click();
      }
    };

    button.onkeydown = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        event.preventDefault();
      }
    };
  }
}

/* Tabbed Input */

const tab_names          = ['a', 'b', 'c', 'd', 'e'];
let   tab_active         = null;

const tab_input_ids      = input_ids;
const tab_input_els      = input_els;

const tab_input_values   = {}; // [tab] = { [id] = value }; [""] = { [id] = default_value };
const tab_input_defaults = {}; //                                    [id] = default_value;
const tab_input_filtered = {}; // [tab] = { [id] = value };

const tab_filter_modes   = ["OR", "AND", "DIFF", "MULTI", "NONE", "ONE", "TWO", "THREE", "FOUR"];
const tab_mode           = {   // [tab] = "" / "Filter"; ['c'] see tab_filter_modes
  a: "",
  b: "",
  c: "OR",
  d: "",
  e: ""
};

// Initialization

function init_tabs() {
  tab_inputs_get();

  tab_input_values[""] = tab_input_defaults;
  tab_to_values   ("");

  for (const tab of tab_names) {
    tab_input_values  [tab] = {};
    tab_input_filtered[tab] = {};
    tab_to_defaults   (tab);
  }

  tab_filtered_upd();
  tab_infos_init  ();

  tab_attach  ('c');
  tab_activate('c');

  tab_names.forEach((tab, index) => {
    const button = document.getElementById('tab-' + tab);
    if  (!button)  return;

    button.oncontextmenu = event => {
      event.preventDefault();
      tab_invert(tab, event.shiftKey);
    };

    button.onclick = event => tab_click(tab, event.shiftKey, event.ctrlKey, event.altKey);

    button.onkeyup = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        tab_click(tab, event.shiftKey, event.ctrlKey, event.altKey); // button.click() not passes *Key modifiers
      }
    };

    button.onkeydown = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        event.preventDefault();
        return;
      }

      const is_prev = (key === 'ArrowLeft' ) || (key === 'ArrowUp'  );
      const is_next = (key === 'ArrowRight') || (key === 'ArrowDown');

      if  (!is_prev && !is_next) return;

      event.preventDefault();

      const size = tab_names.length;
      const goto = (is_prev && event.ctrlKey) ?   0         :
                   (is_next && event.ctrlKey) ?   size  - 1 :
                    is_prev                   ? ((index - 1 + size) % size)
                                              : ((index + 1)        % size); // is_next

      const button_goto = document.getElementById('tab-' + tab_names[goto]);
      if   (button_goto) {
            button_goto.focus();
      }
    };
  });
}

// Base

function tab_inputs_get() {
  tab_input_ids.forEach(id => {
    const input = document.getElementById(id);
    if  (!input)  return;

    tab_input_els[id] = input;
  });
}

// Attachment

function tab_attach(tab) {
  for (const id in tab_input_defaults) {
    const input  = tab_input_els[id];
    if  (!input)   continue;

    input.classList.add   ('tab-' + tab);
  }
}

function tab_detach(tab) {
  for (const id in tab_input_defaults) {
    const input  = tab_input_els[id];
    if  (!input)   continue;

    input.classList.remove('tab-' + tab);
  }
}

// Data

function tab_to_values(tab) {
  tab_input_ids.forEach(id => {
    const input = tab_input_els[id];
    if  (!input)  return;

    const value = input.type === 'checkbox' ? input.checked : input.value;

    tab_input_values[tab][id] = value;
  });
}

function tab_to_inputs(tab) {
  tab_input_ids.forEach(id => {
    const input = tab_input_els[id];
    if  (!input)  return;

    if (input.type === 'checkbox') {
      input.checked =   tab_input_values[tab][id];
    }
    else {
      const value   =   tab_input_values[tab][id];
      input.value   =             value;

      tab_input_adjust(input, id, value);
    }
  });
}

function tab_to_defaults(tab) {
  for (const id in tab_input_defaults) {
         tab_input_values[tab][id]  =  tab_input_defaults[id];
  }
}

function tab_is_changed (tab) {
  for (const id in tab_input_defaults) {
    if  (tab_input_values[tab][id] !== tab_input_defaults[id]) return true;
  }

  return false;
}

function tab_is_filtered(tab) {
  for (const id in tab_input_defaults) {
    if  (tab_input_values[tab][id] !== tab_input_filtered[tab][id]) return false;
  }

  return true;
}

// Filtered

function tab_filtered_upd() {
  for (const tab of tab_names) {
    for (const id in tab_input_defaults) {
      tab_input_filtered[tab][id] = tab_input_values[tab][id];
    }
  }
}

function tab_filtered_mark() {
  tab_filtered_upd();

  for (const id in tab_input_defaults) {
    const input  = tab_input_els[id];
    if  (!input)   continue;

    const  changed = tab_input_values[tab_active][id] !== tab_input_defaults[id];
    const filtered = true;

    tab_input_mark(input, changed, filtered);
  }

  for (const tab of tab_names) {
    const  changed = tab_is_changed (tab);
    const filtered = tab_is_filtered(tab);

    tab_mark(tab, changed, filtered);
  }
}

// Clear

function tab_clear(tab, shift) {
  if (shift) {
    for (const tab of tab_names)
      tab_clear(tab, false);

    return;
  }

  if (tab === tab_active) {
    tab_to_values  (tab);
    tab_inputs_lo  (tab);

    tab_to_defaults(tab);
    tab_to_inputs  (tab);
    tab_inputs_hi  (tab);
  } else {
    tab_to_defaults(tab);
  }

  tab_infos_clr(tab);
  tab_mark     (tab, false, tab_is_filtered(tab));
}

// Changed Inputs Marking

function tab_input_changed(input) {
  const id       = input.id;
  const value    = input.type === 'checkbox' ? input.checked : input.value;

  tab_input_values[tab_active][id] = value;

  const  changed = value !== tab_input_defaults            [id];
  const filtered = value === tab_input_filtered[tab_active][id];

  tab_input_mark  (input, changed, filtered);
  tab_input_adjust(input, id, value); // Need for not changed also

  if (!filtered) {
    tab_mark  (tab_active, undefined, false); // Mark tab as not-filtered
  }
  else {
    tab_update(tab_active); // Need to check whole tab to determine tab marker
  }
}

function tab_input_mark (input,           changed,    filtered) {
  input.classList.toggle(     'changed',  changed || !filtered);
  input.classList.toggle(     'default', !changed             );
  input.classList.toggle('not-filtered',             !filtered);
}

// What to do with changed/not-filtered inputs: mark / unmark
function tab_inputs_mark(tab, mark) {
  for (const id in tab_input_defaults) {
    const input  = tab_input_els[id];
    if  (!input)   continue;

    const  changed = tab_input_values[tab][id] !== tab_input_defaults     [id];
    const filtered = tab_input_values[tab][id] === tab_input_filtered[tab][id];

    if (changed || !filtered) {
      if (mark) tab_input_mark(input, changed, filtered);
      else      tab_input_mark(input, false,   true    );
    }
  }
}

function tab_inputs_lo(tab) {
  tab_inputs_mark(tab, false);
}

function tab_inputs_hi(tab) {
  tab_inputs_mark(tab, true);
}

// Input Size Adjust

let      tab_input_adjustables_range = null;

function tab_input_adjustables_init    () {
         tab_input_adjustables_range = {};

  tab_input_ids.forEach(id => {
    const input = tab_input_els[id];
    if  (!input)  return;

    if   (input.hasAttribute('data-adjustable')) {
      tab_input_adjustables_range[id] = { min: input.size, size: input.size, max: input.maxLength };
    }
  });
}

function tab_input_adjust(input, id, value) {
  if   (!tab_input_adjustables_range)
         tab_input_adjustables_init();

  const  range  = tab_input_adjustables_range[id];
  if   (!range)   return;

  const  length = value.length;
  const  size   =       length < range.min ? range.min
                :       length > range.max ? range.max
                :       length;

  if    (range.size !== size) {
         range.size =   size;
         input.size =   size;
  }
}

// Input Info

let      tab_infos_upd_key = null;

const    tab_infos_el      = {}; //           [id] = info_el;
const    tab_infos         = {}; // [tab] = { [id] = info };

function tab_infos_init() {
  for (const tab of tab_names) {
    tab_infos[tab] = {};
  }

  for   (const id in tab_input_defaults) {
    const info_el  = document.getElementById('info-' + id);
    if  (!info_el)   continue;

    const input    = tab_input_els[id];
    if  (!input)     continue;

    tab_infos_el[id] = info_el;

    for (const tab of tab_names) {
      tab_infos[tab][id] = "";
    }

    input.onfocus = ()    => tab_input_info_focus(id);
    input.onblur  = event => tab_input_info_blur (input, event.relatedTarget);
  }
}

function tab_info_to_el(id, info) {
  const info_el = tab_infos_el [id];
  const focused = tab_input_els[id] === document.activeElement;

  info_el.value         = info;
  info_el.style.display = info && !focused ? 'block' : 'none';
}

function tab_info_set(tab, id, info, is_tab_switch = false) {
  tab_infos[tab][id] = info;

  if ((tab === tab_active) && !is_tab_switch) {
    tab_info_to_el(id, info);
  }
}

function tab_info_upd(tab, id, is_tab_switch = false) {
  const info = tab_input_info_calc(tab, id);

  tab_info_set(tab, id, info, is_tab_switch);
}

function tab_infos_clr(tab) {
  const infos = tab_infos[tab];

  for (const id in infos) {
    tab_info_set(tab, id, "");
  }
}

function tab_infos_set(tab) {
  const infos = tab_infos[tab];

  for (const id in infos) {
    tab_info_to_el(id, infos[id]);
  }
}

function tab_infos_upd        (upd_key) {
  if   (!tab_infos_upd_key)
       { tab_infos_upd_key  =  upd_key; return; } // No update on page load (all infos are "")

  if    (tab_infos_upd_key === upd_key) return;
         tab_infos_upd_key  =  upd_key;

  for (const tab of tab_names) {
    const infos = tab_infos[tab];

    for (const id in infos) {
      tab_info_upd(tab, id);
    }
  }
}

function tab_input_info_calc(tab, id) {
  const  value  = tab_input_values[tab][id];
  if   (!value)   return "";

  const  values = { ...tab_input_defaults, [id]: value };

  const  info   = get_filter_info(values);

  return info;
}

function tab_input_info_focus(id) {
  tab_infos_el[id].style.display = 'none';
}

function tab_input_info_blur(input, target) {
  const is_tab_switch = target && target.classList.contains('tab-btn') && (target.id !== ('tab-' + tab_active));

  tab_info_upd(tab_active, input.id, is_tab_switch);
}

// Mode

function tab_mark_filters_count() {
  return tab_marks().filter(tab => tab_mark_is_filter(tab)).length;
}

function tab_set_text(tab, text) {
  const button = document.getElementById('tab-' + tab);
  if  (!button)  return;

  const text_cur = button.textContent;
  if   (text_cur === text) return;

  button.textContent = text;
}

function tab_set_center() {
  let tab_text = "Filter";
  if (tab_mark_filters_count()) tab_text += ' ' + tab_mode['c'];
  tab_set_text('c', tab_text);
}

function tab_toggle(tab, shift) {
  if(tab === 'c') {
    if (!tab_mark_filters_count()) return;

    const size = tab_filter_modes.length;
    const curr = tab_filter_modes.indexOf(tab_mode[tab]);
    const next = shift
               ? ((curr - 1 + size) % size)
               : ((curr + 1)        % size);

    tab_mode[tab]  =  tab_filter_modes[next];
  } else {
    tab_mode[tab]  = (tab_mode[tab] !== "Filter") ?        "Filter" :     "";
    const tab_text = (tab_mode[tab] === "Filter") ? "Mark x Filter" : "Mark";
    tab_set_text(tab, tab_text);
  }

  tab_set_center();
}

// Presentation

function tab_activate(tab_to, shift = false) {
  if (tab_to === tab_active) {
    tab_toggle(tab_to, shift);
    return;
  }

  const tab_from = tab_active;
  if   (tab_from) {
    const button_from = document.getElementById('tab-' + tab_from);
    if   (button_from) {
          button_from . classList.remove('active');
    }
  }

  const button_to = document.getElementById('tab-' + tab_to);
  if   (button_to) {
        button_to . classList.add('active');
  }

  tab_active = tab_to;

  if (shift) tab_toggle(tab_to, shift);
}

function tab_mark(tab, changed, filtered) {
  const button = document.getElementById('tab-' + tab);
  if  (!button)  return;

  button.classList.toggle(     'changed', changed || !filtered); // Class 'changed' semantics is broader than changed state
  button.classList.toggle('not-filtered',            !filtered);
}

// Transition

function tab_update(tab_new) {
  tab_to_values(tab_active);
  tab_mark     (tab_active, tab_is_changed(tab_active), tab_is_filtered(tab_active));

  if (tab_new !== tab_active) {
    tab_inputs_lo(tab_active);
    tab_detach   (tab_active);

    tab_attach   (tab_new);
    tab_to_inputs(tab_new);
    tab_inputs_hi(tab_new);

    tab_infos_set(tab_new);
  }
}

function tab_switch(tab, shift) {
  tab_update  (tab);
  tab_activate(tab, shift);
}

// Click Handlers

function tab_invert(tab, shift) {
  if (shift) {
    for (const tab of tab_names)
      tab_invert(tab, false);

    return;
  }

  const button = document.getElementById('tab-' + tab);
  if  (!button)  return;

  if  (!button.classList.contains('changed')) return; // See tab_mark for class 'changed' semantics

  button.classList.toggle('inverted');
}

function tab_click(tab, shift, ctrl, alt) {
  if (alt)
    tab_clear (tab, shift);
  else if (ctrl)
    tab_toggle(tab, shift);
  else
    tab_switch(tab, shift);
}

function tab_action() {
  tab_update(tab_active);

  process_filter(); // Go out
}

// Layout

let      tab_layout_compact = false;

function tab_layout_upd() {
  if    (is_first_render()) return;

  const  compact  =  is_screen_narrow();
  if    (compact === tab_layout_compact) return;

  const  tab_row  =  document.querySelector('.tab-row');
  if   (!tab_row)    return;

  tab_row.classList.toggle('compact', compact);
  tab_layout_compact                = compact;
}

// Interface

function tab_get(tab) {
  if (tab === tab_active) tab_update(tab);

  const button = document.getElementById('tab-' + tab);
  if  (!button)  return null;

  const inverted = button.classList.contains('inverted');

  return { changed: tab_is_changed(tab), inverted, values: tab_input_values[tab] };
}

function tab_filter_inputs() {
  return tab_get('c');
}

function tab_filter_mode() {
  return tab_mode['c'];
}

function tab_marks() {
  return ['a', 'b', 'd', 'e'];
}

function tab_mark_is_filter(tab) {
  return tab_mode[tab] === "Filter";
}

/* Grid Cells Order */

let      grid_el = null;

function grid_get() {
  if   (!grid_el) grid_el = document.querySelector('.in-grid');

  return grid_el;
}

function grid_columns_count() {
  const  grid = grid_get();
  if   (!grid)  return 0;

  // "250px 250px 250px"
  const  columns = window.getComputedStyle(grid).getPropertyValue('grid-template-columns');
  let    count   = 0;
  let    start   = 0;

  do {
    const index = columns.indexOf('px', start);
    if   (index === -1) break;

    count++;
    start = index + 3; // 'px' and space
  }
  while((start + 2) <= columns.length);

  return count;
}

let      grid_cells_els = null;
let      grid_cells_ord = null;

let      grid_observer  = null;

function grid_cells_order() {
  if    (is_first_render()) return;

  const  grid = grid_get();
  if   (!grid)  return;

  if   (!grid_cells_els) {
         grid_cells_els = Array.from(grid.children);
         grid_cells_ord = 3;
  }

  if   (!grid_observer) {                        // Matches call order in process_filter
         grid_observer = new ResizeObserver(() => { tab_layout_upd(); grid_cells_order(); });
         grid_observer . observe(grid);
  }

  const  ord  =  grid_columns_count();
  if    (ord === grid_cells_ord) return;

  const  els  =  grid_cells_els;

  switch (grid_cells_ord + ' >> ' + ord) {

    case '1 >> 2':                     // 0 1 2 3 5 4 // 1 col
      grid.moveBefore(els[2], els[4]); // 0 1 3 5 2 4
      grid.moveBefore(els[1], els[5]); // 0 3 1 5 2 4 // 2 cols
      break;

    case '2 >> 1':                     // 0 3 1 5 2 4 // 2 cols
      grid.moveBefore(els[2], els[3]); // 0 2 3 1 5 4
      grid.moveBefore(els[1], els[2]); // 0 1 2 3 5 4 // 1 col
      break;

    case '2 >> 3':                     // 0 3 1 5 2 4 // 2 cols
      grid.moveBefore(els[5], null  ); // 0 3 1 2 4 5
      grid.moveBefore(els[3], els[4]); // 0 1 2 3 4 5 // 3 cols
      break;

    case '3 >> 2':                     // 0 1 2 3 4 5 // 3 cols
      grid.moveBefore(els[5], els[2]); // 0 1 5 2 3 4
      grid.moveBefore(els[3], els[1]); // 0 3 1 5 2 4 // 2 cols
      break;

    case '1 >> 3':                     // 0 1 2 3 5 4 // 1 col
      grid.moveBefore(els[4], els[5]); // 0 1 2 3 4 5 // 3 cols
      break;

    case '3 >> 1':                     // 0 1 2 3 4 5 // 3 cols
      grid.moveBefore(els[5], els[4]); // 0 1 2 3 5 4 // 1 col
      break;
  }

  grid_cells_ord = ord;
}

/* Checkboxes Filtered States */

let chks_filtered_states = null;

function init_chks_filtered_states(chks_chain) {
  chks_filtered_states = {};

  const count = chks_chain.length;

  for (let index = 0; index < count; index++) {
    const elem    = chks_chain[index];

    const id      = elem.id;
    if  (!id)       return;

    const checked = elem.checked;
    const accent  = window.getComputedStyle(elem).accentColor;

    chks_filtered_states[id] = { elem, checked, accent };
  }
}

function upd_chk_filtered_state(id, id_linked = null) {
  if   (id_linked) upd_chk_filtered_state(id_linked);

  const state    = chks_filtered_states[id];
  if  (!state)     return;

  const elem     = state.elem;

  const checked  = elem.checked;
  const accent   = window.getComputedStyle(elem).accentColor;

  const filtered = checked !== state.checked ? false
                 : checked
                 ? accent  === state.accent  : true;

  elem.classList.toggle('not-filtered', !filtered);
}

/* Date Change */

// what: "prev" / "curr"
// half_view: above and below the central option of menu
function date_change_menu(what, half_view = 3) {
  const menu_old = document.getElementById('date-change-menu');
  if   (menu_old)  menu_old.remove_ex('skip-focus');

  const m_dates  = dates_main();
  const i_date   = m_dates.indexOf(date_main(what));
  const i_min    = 0;
  const i_max    = m_dates.length - 1;
  let   i_beg    = i_date - half_view;
  let   i_end    = i_date + half_view;

  if   (i_beg < i_min) {
        i_end = Math.min(i_end + (i_min - i_beg), i_max);
        i_beg = i_min; }

  if   (i_end > i_max) {
        i_beg = Math.max(i_beg - (i_end - i_max), i_min);
        i_end = i_max; }

  let   a_beg =         i_beg; // Above beg
  let   b_end = i_max - i_end; // Below end

  const btn_other  = document.getElementById('span-btn-' + (what === "prev" ? "curr" : "prev"));
  const btn_caller = document.getElementById('span-btn-' +  what);
  const menu       = document.createElement ('div');

  menu.className   =             'menu';
  menu.id          = 'date-change-menu';
  menu.setAttribute ('role',     'menu');

  menu.remove_ex   = skip_focus => {
    document.removeEventListener('click', menu.outside_click);
    menu.remove();

    if   (btn_other && btn_other.isConnected) btn_other.style.pointerEvents = 'auto';
    if  (skip_focus)   return;

    // Page can be reloaded here, so need to find the caller button
    const btn_caller = document.getElementById('span-btn-' + what);
    if   (btn_caller)  btn_caller.focus();
  };

  menu.outside_click = event => {
    if (!menu.contains(event.target)) menu.remove_ex('skip-focus');
  };

  // Defer adding until all currently pending event handlers (menu creation click) have finished
  setTimeout(() => {
    if (menu && menu.isConnected) document.addEventListener('click', menu.outside_click);
  }, 0);

  menu.onkeydown = event => {
    if (event.key === 'Escape') menu.remove_ex();
  };

  const menu_update = opts => {
    if (!opts[0].isConnected) return;

    for (let i = 0; i < opts.length; i++) {
      opt_update(opts[i]);
    }

    setTimeout(menu_update, 300, opts);
  };

  const opt_update = opt => {
    const date = opt.textContent;

    opt.classList.toggle('menu-opt-loading', is_date_loading(date));
    opt.classList.toggle('menu-opt-cached',  is_date_cached (date));

    opt.classList.toggle('menu-opt-prev', date === date_main("prev"));
    opt.classList.toggle('menu-opt-curr', date === date_main("curr"));
  };

  const opt_todate = (opt, date) => {
    opt.textContent = date;
    opt_update(opt);
  };

  const menu_shift = (shift, opts) => {
    if (!shift) return;

    i_beg += shift;
    i_end += shift;
    a_beg += shift;
    b_end -= shift;

    for (let i = i_beg; i <= i_end; i++) {
      opt_todate(opts[i - i_beg], m_dates[i]);
    }
  };

  const init_opt = (opt, date) => {
    opt.className   = 'menu-opt';
    opt.tabIndex    = 0;
    opt.textContent = date;
    opt.setAttribute('role', 'menuitem');

    opt.onclick = () => {
      menu.remove_ex();

      const focus_id = 'span-btn-' + what; // To save in load_stat if needed
      requestAnimationFrame(() => // RAF handles menu closing on cache hit
        setTimeout(load_stat, 0, opt.textContent, what, focus_id));
    };

    opt.onkeyup = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        opt.click();
      }
    };

    opt.onkeydown = event => {
      const key = event.key;
      if ((key === 'Enter') || (key === ' ')) {
        event.preventDefault();
        return;
      }

      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(key)) return;

      event.preventDefault();

      const opts = Array.from(menu.children);
      const size = opts.length;
      const curr = opts.indexOf(opt);
      let   next = -1;

      if        ((key === 'ArrowUp'   ) && event.ctrlKey) {
        next =  0;
      } else if ((key === 'ArrowDown' ) && event.ctrlKey) {
        next =  size - 1;
      } else if ((key === 'ArrowUp'   ) || ((key === 'Tab') && event.shiftKey)) {
        next = (curr - 1 + size) % size;
      } else if ((key === 'ArrowDown' ) ||  (key === 'Tab')) {
        next = (curr + 1)        % size;
      }
      else if   ((key === 'ArrowLeft' ) && event.ctrlKey) {

        const m_shift = -a_beg;
        menu_shift(m_shift, opts);

        next = 0;
      }
      else if   ((key === 'ArrowRight') && event.ctrlKey) {

        const m_shift = +b_end;
        menu_shift(m_shift, opts);

        next = size - 1;
      }
      else if    (key === 'ArrowLeft' ) {

        const m_shift = -Math.min(size - 1, a_beg); // -1 to show one opt from prev page
        menu_shift(m_shift, opts);

        next = m_shift ? curr : 0;
      }
      else if    (key === 'ArrowRight') {

        const m_shift = +Math.min(size - 1, b_end); // -1 to show one opt from prev page
        menu_shift(m_shift, opts);

        next = m_shift ? curr : size - 1;
      }
      else { // Other key. Normally never goes here
        return;
      }

      if (next !== -1) opts[next].focus();
    };
  };

  for (let i = i_beg; i <= i_end; i++) {
    const date = m_dates[i];
    const opt  = document.createElement('div');
    init_opt(opt, date);
    menu.appendChild(opt);
  }

  menu.style.visibility = 'hidden';
  document.body.appendChild(menu);

  const b_rect = btn_caller.getBoundingClientRect();
  const m_rect = menu      .getBoundingClientRect();

  const b_mid  = b_rect.left    + b_rect.width  / 2;
  const m_half =                  m_rect.width  / 2;
  const m_left = window.scrollX + b_mid - m_half;

  let   m_top  = window.scrollY + b_rect.top    - 2 - m_rect.height;
  if   (m_top  < window.scrollY) { // Does not fit above the caller button
        m_top  = window.scrollY + b_rect.bottom + 2;

    if (m_top  > window.innerHeight - m_rect.height + window.scrollY) // Does not fit below the caller button
        m_top  = window.innerHeight - m_rect.height + window.scrollY;

    if (m_top  < window.scrollY) { // Does not fit in the window
      if (half_view > 1) {
        date_change_menu(what, half_view - 1); // Re-enter with menu shrinked
        return;
      }
    }
  }

  menu.style.left       = m_left + 'px';
  menu.style.top        = m_top  + 'px';
  menu.style.visibility = 'visible';

  const opts = Array.from(menu.children);
  menu_update(opts);
  opts[i_date - i_beg].focus();

  if (btn_other) {
    const b_rect = btn_other.getBoundingClientRect();
    const m_rect = menu     .getBoundingClientRect();

    const is_overlap = (m_rect.bottom >= b_rect.top   ) &&
                       (m_rect.top    <= b_rect.bottom);

    if   (is_overlap) btn_other.style.pointerEvents = 'none';
  }
}

// EOF






