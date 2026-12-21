/* Player */

// Common

let   timer_tick_interval   = 2000;  // milliseconds

let   players_video         = [];    // of any type, for entire page

// Coll

const coll_pls              = ['v', 'a', 'b']; // pl = 'v' for video, pl = 'a' / 'b' for audio

const coll_keys             = [];    // "", '2', '3', etc.
const coll_data             = {};    // [coll_key] = {
                                     //  present,
                                     //  buttons,
                                     //
                                     //  player_els,
                                     //  player_songs,
                                     //  song_states,
                                     //
                                     //  duration,
                                     //  du_magic,
                                     //  song_begins,
                                     //  song_order
                                     // };

//    present               = false; // true if initialized
//    buttons               = false; // true if present

//    player_els            = {};    // [pl]       = player;  pl = 'v' / 'a' / 'b'
//    player_songs          = {};    // [pl]       = song_id; pl = 'v' / 'a' / 'b'
//    song_states           = {};    // [song_id]  = state: "played" / "paused", can be 0..3 states

//    duration              = null;  //  seconds
//    du_magic              = null;  //  helper
//    song_begins           = {};    // [song_id]  = seconds
//    song_order            = [];    // [song_num] = song_id, song_num: 0..

// Item

const item_keys             = [];    // "", '2', '3', etc.
const item_data             = {};    // [item_key] = {
                                     //  present,
                                     //  type_name,
                                     //  ...
                                     // };

//    item_present          = false; // true if initialized
//    item_type_name        = null;  // "Song" (default), "Dance", etc.
//    item_song_list_file   = null;  // url
//    item_song_root        = null;  // url

//    item_cover            = null;  // element
//    item_player           = null;  // element
//    item_time_span        = null;  // element

//    item_player_load_time = 0;     //  milliseconds
//    item_player_running   = false; //  true if started
//    item_random_next      = false; //  true if random
//    item_song_to_start    = null;  //  song_id to start at next timer tick
//    item_song_states      = {};    // [song_id]        = state: "played" / "paused", can be 0..1 states
//    item_song_base_time   = {};    // [song_id]        = seconds, song start time in playlist
//    item_song_file_names  = {};    // [song_id]        = song_file_name
//    item_file_name_songs  = {};    // [song_file_name] = song_id

// Sing

const sing_keys             = [];    // "", '2', '3', etc.

/* Player Control */

//       is_audio(player) { return player && (player.localName === 'audio'); }
function is_video(player) { return player && (player.localName === 'video'); }

function get_item_data_key(player) {
  if   (!player)       return null;

  const  type_pre      = 4;

  const  player_id     = player.id;
  if   (!player_id.startsWith("item")) return null;

  const  player_beg    = player_id.indexOf('-song-player');
  if    (player_beg   === -1) return null;

  const  item_key      = player_id.slice(type_pre, player_beg);
  const  item_data_key = item_data[item_key];

  return item_data_key;
}

function get_song_curr(player) {
  if   (!player)     return null;

  const  type_pre    = 4;

  const  player_id   = player.id;
  const  player_beg  = player_id.indexOf('-song-player');
  if    (player_beg === -1) return null;

  const  player_type = player_id.slice(0, type_pre);
  if   ((player_type !== "coll") && (player_type !== "item")) return null; // not handled player type

  const  data_key    = player_id.slice (type_pre, player_beg);
  const  song_id     = get_song_id_curr(player, player_type, data_key);
  if   (!song_id)    return null;

  const  song        = document.getElementById(song_id);
  if   (!song)       return null;

  return { song, player_type, data_key };
}

function get_playlist(player) {
  if   (!player)    return null;

  const  player_id  = player.id;
  const  player_beg = player_id.indexOf('-song-player');
  if    (player_beg === -1) return null;

  const  pre_id     = player_id.slice(0, player_beg) + '-song-list';
  const  pre        = document.getElementById(pre_id);
  if   (!pre)       return null;

  const  playlist   = pre.closest('details');

  return playlist;
}

function player_curr_running(skip = null) {
  for (const player of players_video) {
    if   (skip && (skip === player)) continue;

    if  (!player.paused) return player;

    const item_data_key  = get_item_data_key(player);
    if  (!item_data_key) continue;

    if   (item_data_key.player_running) return player;
    if   (item_data_key.song_to_start ) return player;
  }

  return null;
}

function player_most_visible(add_playlist = false) {
  if (document.fullscreenElement) return document.fullscreenElement; // assume it is player

  let       player   =  null;
  let       visible  =  0;

  const   w_height   =  window.innerHeight;

  const     eps      =  0.5; // see scroll_to_view

  players_video.forEach(p => {
    const p_rect     =  p.getBoundingClientRect();

    const p_top      =  p_rect.top;
    let   p_bottom   =  p_rect.bottom;

    if (add_playlist) {
      const playlist =  get_playlist(p);          // use "song-list" div
      if   (playlist && playlist.open) p_bottom = playlist.parentElement.getBoundingClientRect().bottom;
    }

    const p_visible  =  Math.min(p_bottom, w_height) - Math.max(p_top, 0);

    if     (visible  < (p_visible - eps)) {
            visible  =  p_visible;
            player   =  p;
    }
  });

  return player;
}

function lines_in_window(songs) {
  if   (!songs)     return undefined;

  const  songs_len  = songs.length;
  if   (!songs_len) return undefined;

  const  s0_rect    = songs[0].getBoundingClientRect();
  const  wn_height  = window.innerHeight;
  let    lines_raw;

  // Both branches give the same results
  //
  if    (songs_len  === 1) {
    const s0_margin = parseFloat(getComputedStyle(songs[0]).marginBottom); // no top margin
    const s0_step   = s0_rect.height + s0_margin;

    lines_raw       = wn_height / s0_step;
  }
  else {
    const sl_rect   = songs[songs_len - 1].getBoundingClientRect();
    const ss_step   = sl_rect.top - s0_rect.top;

    lines_raw       = wn_height * (songs_len - 1) / ss_step;
  }

  const  lines = Math.floor(lines_raw + 0.001) || 1;

  return lines;
}

function is_far_from_window(element) {
  if   (!element) return undefined;

  const  el_rect  = element.getBoundingClientRect();
  const  el_mid   = (el_rect.top + el_rect.bottom) / 2;
  const  el_half  = (el_rect.bottom - el_rect.top) / 2;

  const  vi_mid   = window.innerHeight / 2;
  const  vi_half  = vi_mid;

  const  el_dist  = Math.abs(el_mid - vi_mid) - (el_half + vi_half);
  const  vi_dist  = window.innerHeight * 2;
  const  is_far   = el_dist > vi_dist;

  return is_far;
}

function is_within_window(element) {
  if   (!element)  return undefined;

  const  el_rect   = element.getBoundingClientRect();

  const  el_top    = el_rect.top;
  const  el_bottom = el_rect.bottom;

  const  wn_height = window.innerHeight;

  const  eps       = 0.5; // see scroll_to_view

  return (el_top > (0 - eps)) && (el_bottom < (wn_height + eps));
}

function scroll_to_view(player, instant = false) {
  if  (document.fullscreenElement) return;
  if  (!is_video(player))          return;

  const p_rect   = player.getBoundingClientRect();

  const p_top    = p_rect.top;
  const p_bottom = p_rect.bottom;

  const p_height = p_rect.height;
  const w_height = window.innerHeight;

  const eps      = 0.5; // diffs up to 0.47 (abs value) were encountered (both negatives and positives)

  if   (Math.abs(p_top) < eps) return; // in place already

  // For player within window scroll to start anyway
  //
  //  ((p_top > (0 - eps)) && (p_bottom < (w_height + eps)))

  // For window within player do not touch if played (also can be poster if paused)
  // For scrolling to start: press 'pause' within timer_tick_interval after 'play'
  //
  if (((p_top < (0 + eps)) && (p_bottom > (w_height - eps))) && !player.paused) return;

  /*
  alert('p_top'    + ': ' + p_top    + '\n' +
        'p_bottom' + ': ' + p_bottom + '\n' +
        'p_height' + ': ' + p_height + '\n' +
        'w_height' + ': ' + w_height);
  */

  const block = (p_height > (w_height - eps)) && // player is tall
                (p_bottom > (0        - eps)) && // bottom is
                (p_bottom < (w_height + eps)) && // within window
                                                 //
                !player.paused                   // is played (also can be poster if paused)

              ? 'end'
              : 'start'; // 'start' is better overall than 'center'

  if (!instant) instant = is_far_from_window(player);

  player.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block });
}

function scroll_to_view_timed(player) {
  if  (document.fullscreenElement) return;
  if  (!is_video(player))          return;

  scroll_to_view(player); // for case of the frame (or poster) is rendered already

  requestAnimationFrame(() => // two RAFs and timer are actually needed for some cases
    requestAnimationFrame(() =>
      setTimeout(scroll_to_view, 0, player))); // for case of rendered with small delay

  player.waiting_to_scroll =
      setTimeout(scroll_to_view, timer_tick_interval, player); // for case of not rendered above
}

function poster_to_show(player, end = false, scroll = true) {
  if (!is_video(player) || !player.poster) return;

  if (end && !player.poster_end_checked) {
              player.poster_end_checked = true;

    const poster_end = player.getAttribute("data-poster-end");
    if   (poster_end)  player.poster           = poster_end;
  }

  player.src = player.currentSrc; // reset video to show poster, with respect to preload="none"
//player.load() alone also shows poster, but forces a load, so ignores preload="none"

  if (scroll) scroll_to_view_timed(player);
}

function player_check_network(player) {
  if   (!player) return;
  if   ( player.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE) return; // 3
  if   ( player.paused) return;

         player.pause(); // can be in played state for an empty source, and not player_to_pause here
}

function player_to_pause(player) {
  if   (!player) return;

  player.pause();

  const item_data_key  = get_item_data_key(player);
  if  (!item_data_key) return;

  item_data_key.player_running = false;
  item_data_key.song_to_start  = null;
}

function player_to_play(player) {
  if   (!player) return;

  if (is_video(player)) {
    const running = player_curr_running(player );
    if   (running)  player_to_pause    (running);
  }

  player.play()
    .then (() => {})
    .catch(() => {});

  const item_data_key  = get_item_data_key(player);
  if  (!item_data_key) return;

  item_data_key.player_running = true;
}

function player_toggle_play(player, controls = false, scroll = false) {
  if (!player) return;

  if (!player.paused) { player_to_pause(player); return; }

  if (!player.duration &&
      (player.networkState !== HTMLMediaElement.NETWORK_IDLE)     &&      // 1
      (player.networkState !== HTMLMediaElement.NETWORK_LOADING)) return; // 2

  if  (controls && !player.controls) player.controls = true;

  if  (scroll) scroll_to_view(player);

  player_to_play(player);
}

function  goto_song_random(player) {
  if    (!player) return;

  const   curr    = get_song_curr(player);
  if    (!curr)   return;

  const { song, player_type, data_key } = curr;

  const   song_id_random  = get_song_id_random(song.id, player_type, data_key);
  if    (!song_id_random) return;

  switch (player_type) {
    case "coll": goto_song(song_id_random, 'v'); return;
    case "item": goto_song(song_id_random);      return;
  }
}

function  goto_song_step(player, step) {
  if    (!player) return;

  const   curr    = get_song_curr(player);
  if    (!curr)   return;

  const { song, player_type, data_key } = curr;

  const   song_id_step  = get_song_id_step(song.id, player_type, data_key, step);
  if    (!song_id_step) return;

  switch (player_type) {
    case "coll": goto_song(song_id_step, 'v'); return;
    case "item": goto_song(song_id_step);      return;
  }
}

function goto_song(song_id, pl) {
  if (!song_id) return;

  if (pl === undefined) // Item Players
  {
    const item_match = song_id.match(/^item(.*?)-\d+$/); // song_id format: item?-#
    if  (!item_match) return;

    const item_key   = item_match[1];
    const item_name  ="item" + item_key;
    const play_name  = item_name + '-song-player';

    const player = document.getElementById(play_name);
    if  (!player) return;

    const song_file_name = item_data[item_key].song_file_names[song_id];
    if  (!song_file_name) return;

    const player_src_cur = player.currentSrc;
    const player_src_new = item_data[item_key].song_root + song_file_name;

    /*
    alert('[' + player_src_cur      + ']\n' +
          '[' + player_src_new      + ']\n' +
          '[' + player.paused       + ']\n' +
          '[' + player.networkState + ']\n' +
          '[' + player.readyState   + ']');
    */

    // 4.8.11.2 Location of the media resource
    // If a src attribute of a media element is set or changed,
    // the user agent [browser] must invoke the media element's media element load algorithm.
    //
    // For preload="none" no actual load is performed in case of src change.
    // Calling load() performs metadata load for preload="none".

    if (player_src_cur !== player_src_new) // start a new src
    {
        player.src       = player_src_new; // loads with respect to preload value
                                           // and shows poster
        scroll_to_view_timed(player);      // to poster

        item_data[item_key].player_load_time = Date.now();
        item_data[item_key].song_to_start    = song_id; // defer to next timer tick
    }
    else // src is already set to song_id
    {
      if (player.paused) {
        if ((player.networkState === HTMLMediaElement.NETWORK_IDLE) ||  // 1
            (player.networkState === HTMLMediaElement.NETWORK_LOADING)) // 2
        {
          scroll_to_view(player);
          player_to_play(player);
        }
      } else { // played
        player_to_pause(player);
      }
    }
  }
  else // Coll Players
  {
    const coll_match = song_id.match(/^coll(.*?)-\d+$/); // song_id format: coll?-#
    if  (!coll_match)  return;

    const coll_key   = coll_match[1];
    const player_els = coll_data[coll_key].player_els;

    if (pl === '?') { // find available: 'a' / 'b' / 'v'
      const   pa  =  player_els['a'];
      const   pb  =  player_els['b'];
      const   pv  =  player_els['v'];

      if     (pa && (pa.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE /* 3 */ )) { pl = 'a'; }
      else if(pb && (pb.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE /* 3 */ )) { pl = 'b'; }
      else if(pv && (pv.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE /* 3 */ )) { pl = 'v'; }

      /*
      alert('pl: ' + pl + '\n' +
            'pa: ' + pa.paused + ' / ' + pa.networkState + ' / ' + pa.readyState + '\n' +
            'pb: ' + pb.paused + ' / ' + pb.networkState + ' / ' + pb.readyState + '\n' +
            'pv: ' + pv.paused + ' / ' + pv.networkState + ' / ' + pv.readyState);
      */
    }

    const player = player_els[pl];
    if  (!player)  return;

    /*
    alert('[' + pl                  + ']\n' +
          '[' + player.paused       + ']\n' +
          '[' + player.networkState + ']\n' +
          '[' + player.readyState   + ']');
    */

    const song_id_curr = get_song_id_curr(player, "coll", coll_key);

    if   (song_id_curr === song_id) // player is already on song_id
    {
      if   (player.paused) {
        if (player.duration || (player.networkState === HTMLMediaElement.NETWORK_IDLE)) // 1
        {
            scroll_to_view(player);
            player_to_play(player);
        }
      } else {     // played
            player_to_pause(player);
      }
    }
    else // start another song_id
    {
      if (player.duration || (player.networkState === HTMLMediaElement.NETWORK_IDLE)) // 1
      {
          player.currentTime = coll_data[coll_key].song_begins[song_id];

          scroll_to_view(player);
          player_to_play(player);
      }
    }
  }
}

/* Input Handlers */

function kb_arrows(e) {
  const k = e.key;
  if  (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(k)) return;

  e.preventDefault();

  const focused = e.target;
  if  (!focused) return;

  const song = focused.closest('span.song-line[id]');
  if  (!song) return;

  const buttons = song.querySelectorAll('span[role="button"]');
  if  (!buttons.length) // song is button
  {
    const songs     = Array.from(song.parentElement.querySelectorAll('span.song-line[id]'));
    const songs_len = songs.length;

    const lines     = lines_in_window(songs);

    const ln_off    = 1;
    const pg_off    = Math.ceil(lines / 8);

    const cur_idx   = songs.indexOf(song);
    if   (cur_idx === -1) return;

    const step_lr   = e.ctrlKey ? songs_len : Math.max(lines - (pg_off * 2) - 1, 1);
    const step_ud   = e.ctrlKey ? songs_len : 1;

    let   new_idx;
    let   scr_idx;
    let   is_dist;
    let   block;

    switch (k) {
      case "ArrowLeft":
        new_idx = Math.max(cur_idx - step_lr, 0);
        scr_idx = Math.max(new_idx - pg_off,  0);
        is_dist = true;
        block   = 'start';
        break;

      case "ArrowRight":
        new_idx = Math.min(cur_idx + step_lr, songs_len - 1);
        scr_idx = Math.min(new_idx + pg_off,  songs_len - 1);
        is_dist = true;
        block   = 'end';
        break;

      case "ArrowUp":
        new_idx = Math.max(cur_idx - step_ud, 0);
        scr_idx = Math.max(new_idx - ln_off,  0);
        is_dist = e.ctrlKey;
        block   = 'start';
        break;

      case "ArrowDown":
        new_idx = Math.min(cur_idx + step_ud, songs_len - 1);
        scr_idx = Math.min(new_idx + ln_off,  songs_len - 1);
        is_dist = e.ctrlKey;
        block   = 'end';
        break;

      default: return;
    }

    songs[new_idx].focus({ preventScroll: true });

    const scr_song = songs[scr_idx];
    if   (is_within_window(scr_song)) return;

    const behavior = is_dist && !is_far_from_window(scr_song) ? 'smooth' : 'instant';
    scr_song.scrollIntoView({ behavior, block });
    return;
  }

  // Buttons inside song

  const cur_button = Array.from(buttons).indexOf(focused);
  if   (cur_button === -1) return;

  if ((k === "ArrowLeft") || (k === "ArrowRight"))
  {
    const new_button = k === "ArrowLeft"
                     ? Math.max(cur_button - 1, 0)
                     : k === "ArrowRight"
                     ? Math.min(cur_button + 1, buttons.length - 1)
                     :   -1;

    if   (new_button !== -1) buttons[new_button].focus();
    return;
  }

  if ((k === "ArrowUp") || (k === "ArrowDown"))
  {
    const new_song = k === "ArrowUp"
                   ? song.previousElementSibling
                   : k === "ArrowDown"
                   ? song.nextElementSibling
                   : null;

    if  (!new_song)  return;

    const new_buttons = new_song.querySelectorAll('span[role="button"]');

    if   (new_buttons[cur_button]) new_buttons[cur_button].focus();
    return;
  }
}

function kbm(event, shift_allow = null) {
  if  (event.altKey || event.ctrlKey || event.metaKey) return true;
  if (!event.shiftKey) return false;
  if (!shift_allow)    return true;

  return typeof shift_allow === "string" ? shift_allow !== event.code : !shift_allow.includes(event.code);
}

function mou(event, pl) {
  const  song = event.target.closest('span.song-line[id]');
  if   (!song)  return;

  goto_song(song.id, pl);
}

function kbu(event, pl) {
  if    (kbm(event)) return;

  const  key = event.key;
  if   ((key !== 'Enter') && (key !== ' ')) return;

  mou (event, pl);
}

function kbd(event) {
  const  key = event.key;
  if   ((key !== 'Enter') && (key !== ' ')) { kb_arrows(event); return; }

  if    (kbm(event, 'Space')) return;

  event .preventDefault();
}

/* Initialization */

function make_hms              (seconds) {
   const secs_int = Math.round (seconds); // to the nearest whole second

   const      h   = Math.floor (secs_int / 3600);
   const       m  = Math.floor((secs_int % 3600) / 60);
   const        s =             secs_int         % 60;

   const      hms = String(h  ).padStart(2, '0') + ':' +
                    String( m ).padStart(2, '0') + ':' +
                    String(  s).padStart(2, '0');
  return      hms;
}

function item_load_song_list(item_key, song_list) {
  const item_name      = "item"   + item_key;
  const item_data_key  =  item_data[item_key];

  const item_type_name =  item_data_key.type_name;
  song_list.innerHTML  = '<span class="text-comment text-ellipsis">' + item_type_name + ' list loading...</span>';

  fetch(item_data_key.song_list_file)
    .then(response => {
      if (!response.ok) { throw new Error(item_type_name + " list not found"); }
      return response.text();
    })
    .then(text => {
      const song_list_lines     = text.trim().split('\n');
      const song_list_lines_cnt = song_list_lines.length;
      if  ((song_list_lines_cnt === 1) && (song_list_lines[0] === "")) {
        throw new Error(item_type_name + " list is empty");
      }

      const lps                 = 3; // lines per song
      const song_list_songs_cnt = Math.floor(song_list_lines_cnt / lps);
      if   (song_list_songs_cnt > 999) {
        throw new Error(item_type_name + " list is too long");
      }

      const song_num_len   = song_list_songs_cnt <=  9 ? 1
                           : song_list_songs_cnt <= 99 ? 2 : 3;
      const length_regex   = /^[0-9]{2,4}\.[0-9]{2}$/;
      let   total_seconds  = 0;
      let   song_list_html = "";
      song_list.innerHTML  = "";

      for(let line_num = 0; line_num < (song_list_songs_cnt * lps); line_num += lps) {
        const song_title       = song_list_lines[line_num    ].trim()
                                .replace(/  +/g, ' ').replace(/_/g, "").replace(/ ?< ?> ?/, "<>");
        const song_file_name   = song_list_lines[line_num + 1].trim()
                                .replace(/  +/g, ' ');
        const song_seconds_str = song_list_lines[line_num + 2].trim();
        const song_seconds     = parseFloat(song_seconds_str);
        const song_num         = String(Math.floor(line_num / lps) + 1).padStart(song_num_len, '0');
        const song_id          = item_name + '-' + song_num;
        const data_name        = 'data-' + item_name;

        if(!song_title || !song_file_name) {
          break; // stop song list processing
        }

        if(!song_seconds_str) {
          throw new Error(item_type_name + ' ' + song_num + " &mdash; Length is not set");
        }
        if(!length_regex.test(song_seconds_str) || isNaN(song_seconds)) {
          throw new Error(item_type_name + ' ' + song_num + " &mdash; Length format is incorrect");
        }

        const song_hms = make_hms(total_seconds);

        const [title_left, title_right] = song_title.split("<>", 2);

        let song_line_html = '<span class="song-line ';
        song_line_html += title_right ? 'line-flex' : 'text-ellipsis';
        song_line_html += '" ' +
         data_name + ' ' +
         'id="' + song_id + '" ' +
         'role="button" style="cursor:pointer;" tabindex="0" ' +
         'onkeydown="kbd(event)" ' +
         'onkeyup  ="kbu(event)" ' +
         'onclick  ="mou(event)">';
        song_line_html += title_right ? '<span class="line-left '  + 'text-ellipsis">' : "";
        song_line_html += song_hms + ' ' + song_num + ' ' + title_left;
        song_line_html += title_right ? '</span>' : "";
        song_line_html += title_right ? '<span class="line-right ' + 'text-ellipsis">' + title_right + '</span>' : "";
        song_line_html += '</span>';               // not needed \n at end for flex         in line-flex
        song_line_html += title_right ? "" : '\n'; //     needed \n at end for inline-block in song-line

        song_list_html += song_line_html;

        const song_file_name_conv = song_file_name.replace(/ /g, "%20");
        if (item_data_key.file_name_songs[song_file_name_conv]) { // already present
          throw new Error(item_type_name + ' ' + song_num + " &mdash; Duplicate file name");
        }
        item_data_key.song_file_names[song_id] = song_file_name_conv;
        item_data_key.file_name_songs[song_file_name_conv] = song_id;

        item_data_key.song_base_time [song_id] = total_seconds;
        total_seconds += song_seconds;
      }
      song_list.innerHTML = song_list_html;

      if (song_list.children.length) {
        // Display current / total times at the summary right

        const summary = song_list.parentElement.firstElementChild;
        const summary_right = document.createElement('span');
        summary_right.className = 'summary-right text-ellipsis';
        summary_right.id = item_name + '-time-span';
        summary_right.textContent = '00:00:00 / ' + make_hms(total_seconds);
        summary.prepend(summary_right);

        item_data_key.time_span = summary_right;
        item_data_key.present   = true;
      }
      else {
         song_list.innerHTML =
           '<span class="text-comment text-ellipsis">No correct ' + item_type_name.toLowerCase() + ' entries found</span>';
      }
    })
    .catch(err => {
      song_list.innerHTML = '<span class="text-comment text-ellipsis">Error: ' + err.message + '</span>';
    });
}

function coll_set_song_list_lines(coll_key) {
  const coll_name = "coll" + coll_key;
  const song_list = document.getElementById(coll_name + '-song-list');
  if  (!song_list)  return;

  const button_attr = coll_data[coll_key].buttons // if no buttons then song is button
                    ? ""
                    : ' role="button" style="cursor:pointer;" tabindex="0"' +
                      ' onkeydown="kbd(event)"' +
                      ' onkeyup  ="kbu(event, \'?\')"' +
                      ' onclick  ="mou(event, \'?\')"';

  const song_lines_cur = song_list.innerHTML.split('\n');
  const song_lines_new = song_lines_cur.map(song_line => {
    const song_id_match = song_line.match(/ (\d+)\./);
    if   (song_id_match) {
      const song_id = coll_name + "-" + song_id_match[1];
      return '<span class="song-line text-ellipsis"' +
                  ' data-' + coll_name +
                  ' id="'  + song_id   + '"' + button_attr + '>' + song_line + '</span>';
    }
    return song_line;
  });
  song_list.innerHTML = song_lines_new.join('\n');
}

function coll_set_song_list_buttons(coll_key) {
  if(           coll_key !== ""  ) return; // not implemented for others
  if(!coll_data[coll_key].buttons) return;

  const coll_name    = "coll" + coll_key;
  let   were_buttons = false;

  document.querySelectorAll('span.song-line[data-' + coll_name + ']').forEach(song => {
  //const song_id   = song.id;
    const song_line = song.innerHTML;
    if(song_line.includes(" video audio audio ")) {
       were_buttons   = true;
       song.innerHTML = song_line.replace(" video audio audio ", // also remove spaces
'<span class="player-button" role="button" tabindex="0" ' +
  'onkeydown="kbd(event)" ' +
  'onkeyup  ="kbu(event, \'v\')" ' +
  'onclick  ="mou(event, \'v\')">' +
  'video</span>' +
'<span class="player-button" role="button" tabindex="0" ' +
  'onkeydown="kbd(event)" ' +
  'onkeyup  ="kbu(event, \'a\')" ' +
  'onclick  ="mou(event, \'a\')">' +
  'audio</span>' +
'<span class="player-button" role="button" tabindex="0" ' +
  'onkeydown="kbd(event)" ' +
  'onkeyup  ="kbu(event, \'b\')" ' +
  'onclick  ="mou(event, \'b\')">' +
  'audio</span>');
    }
  });
  coll_data[coll_key].buttons = were_buttons;
}

function coll_set_song_begins(coll_key) {
  const coll_name = "coll" + coll_key;
  document.querySelectorAll('span.song-line[data-' + coll_name + ']').forEach(song => {
    const song_id   = song.id;
    const [h, m, s] = song.textContent.substring(0, 8).split(':').map(Number);
    coll_data[coll_key].song_begins    [song_id] = (h * 60 + m) * 60 + s;
    coll_data[coll_key].song_order.push(song_id);
  });
}

function coll_init(coll_key) {
  const coll_name = "coll" + coll_key;

  const coll_list = document.getElementById(coll_name + '-song-list');
  if  (!coll_list)  return;

  coll_keys.push(coll_key);
  coll_data     [coll_key] = {
    present     : false,
    buttons     : false,

    player_els  : {},
    player_songs: {},
    song_states : {},

    duration    : null,
    du_magic    : null,
    song_begins : {},
    song_order  : []
  };

  const buttons  =            coll_list.hasAttribute("data-buttons");

  const duration = parseFloat(coll_list.getAttribute("data-duration"));
  const du_magic = parseFloat(coll_list.getAttribute("data-du-magic"));

  if (isNaN(duration) || (duration < 60  ) || (duration > (24 * 60 * 60))) return;
  if (isNaN(du_magic) || (du_magic <  0.5) || (du_magic > 1.5           )) return;

  const coll_data_key    = coll_data[coll_key];

  coll_data_key.buttons  = buttons;

  coll_data_key.duration = duration;
  coll_data_key.du_magic = du_magic;

  coll_set_song_list_lines  (coll_key);
  coll_set_song_list_buttons(coll_key);
  coll_set_song_begins      (coll_key);

  let   player_present = false;
  const play_base      = coll_name + '-song-player-';

  for (const pl of coll_pls) {
    const player = document.getElementById(play_base + pl);
    if   (player) {
      player_present               = true;
      coll_data_key.player_els[pl] = player;
    }
  }

  coll_data_key.present = player_present;
}

function item_init(item_key) {
  const item_name = "item" + item_key;
  const song_list = document.getElementById(item_name + '-song-list');
  if  (!song_list)  return;

  item_keys.push(item_key);
  item_data     [item_key] = {
    present         : false,
    type_name       : null,
    song_list_file  : null,
    song_root       : null,

    cover           : null,
    player          : null,
    time_span       : null,

    player_load_time: 0,
    player_running  : false,
    random_next     : false,
    song_to_start   : null,
    song_states     : {},
    song_base_time  : {},
    song_file_names : {},
    file_name_songs : {}
  };

  const item_data_key          = item_data[item_key];

  item_data_key.type_name      = song_list.getAttribute("data-name") || "Song";
  item_data_key.song_list_file = song_list.getAttribute("data-file");
  item_data_key.song_root      = song_list.getAttribute("data-root");

  item_data_key.cover          = document.getElementById(item_name + '-song-cover' );

  const         player         = document.getElementById(item_name + '-song-player');
  if          (!player)          return;
  item_data_key.player         = player;

  item_load_song_list (item_key, song_list); // also creates and sets time_span, and sets present on success
}

function sing_init(sing_key) {
    sing_keys.push(sing_key);
}

function  video_init() {
  players_video = Array.from(document.querySelectorAll('video'));

  if (!players_video.length) return;

  players_video.forEach(player => {
    player.onclick = () => {
      if (player === document.fullscreenElement) return;
      if (player.controls) return;

      player_toggle_play(player, 'controls', 'scroll');
    };

    player.onfullscreenchange = () => {
      if (player === document.fullscreenElement) {
        const running = player_curr_running(player);
        if  (!running)  return;

        player_to_pause(running);
        return;
      }

      scroll_to_view_timed(player);
    };

    // Playback is ready to start
    // Even if this event fires, the element might still not be potentially playing
    //
    player.onplaying = () => scroll_to_view_timed(player);
  });

  document.onkeyup = event => {
    if (kbm(event, ['KeyP', 'KeyR'])) return;

    const fullscreen_element = document.fullscreenElement;

    if ((event.key === 'Enter') || (event.key === ' ')) {
      const  player =   fullscreen_element;
      if   (!player || (event.target === player)) return;

      player_toggle_play(player);
      return;
    }

    const e_code  = event.code;
    if  (!['KeyR', 'KeyP', 'KeyN', 'KeyM', 'KeyK', 'KeyF', 'KeyB',
           'MediaPlayPause', 'MediaStop', 'MediaTrackPrevious', 'MediaTrackNext'].includes(e_code)) return;

    const player  = player_most_visible(e_code !== 'KeyF');
    const running = player_curr_running();

    const active  = running || player; // running goes first, player is next
    if   (active)   event.preventDefault();

    if (e_code === 'KeyP') {
      if  (fullscreen_element) return;
      if  (!player)            return;

      const playlist = get_playlist(player);
      if  (!playlist)  return;

      clearTimeout(playlist.waiting_to_close);

      if  (event.shiftKey) {
        if  (!playlist.open) return;

        const is_far = is_far_from_window(player);
        if   (is_far)                                      { playlist.open = false; }
        else  playlist.waiting_to_close = setTimeout(() => { playlist.open = false; }, timer_tick_interval);

        scroll_to_view(player, is_far);
        return;
      }

      player_to_pause(player); // unconditionally, see there
      clearTimeout(player.waiting_to_scroll);

      if  (!playlist.open) playlist.open = true;

      const container = playlist.parentElement; // "song-list" div
      const cont_rect = container.getBoundingClientRect();
      const cont_fit  = cont_rect.height < window.innerHeight;

      const curr      = get_song_curr(player);

      if  (!curr) {
        const summary = playlist.querySelector('summary');
        if   (summary)  summary .focus       ({ preventScroll: true });

        const is_far  = is_far_from_window(summary);
        container.scrollIntoView({ behavior: is_far ? 'instant' : 'smooth', block: cont_fit ? 'end' : 'start' });
        return;
      }

      const { song, player_type, data_key } = curr;

      if  ((player_type === "coll") && coll_data[data_key].buttons) {
        const button  = song  .querySelector('span[role="button"]') ; // first button is for video
        if   (button)   button.focus       ({ preventScroll: true });
      }
      else            { song  .focus       ({ preventScroll: true }); }

      let   dest;
      let   block;

      const song_rect   = song.getBoundingClientRect();
      const song_center = (song_rect.top + song_rect.bottom) / 2;

      if   (cont_fit) {
        dest  =  container;
        block = 'end';
      }
      else if  ((song_center      - cont_rect.top) < (window.innerHeight / 2)) {
        dest  =  container;
        block = 'start';
      }
      else if  ((cont_rect.bottom - song_center  ) < (window.innerHeight / 2)) {
        dest  =  container;
        block = 'end';
      }
      else {
        dest  =  song;
        block = 'center';
      }

      const is_far = is_far_from_window(song);
      dest.scrollIntoView({ behavior: is_far ? 'instant' : 'smooth', block });
      return;
    }

    if ((e_code === 'KeyR') && event.shiftKey) {
      const item_data_key  = get_item_data_key(active);
      if  (!item_data_key) return;

      const random_next  = item_data_key.random_next;
      item_data_key.random_next       = !random_next;
      return;
    }

    if  (e_code === 'KeyR')                                       { goto_song_random(active);     return; }

    if ((e_code === 'KeyB') || (e_code === 'MediaTrackPrevious')) { goto_song_step  (active, -1); return; }
    if ((e_code === 'KeyN') || (e_code === 'MediaTrackNext'    )) { goto_song_step  (active, +1); return; }

    if  (e_code === 'KeyM') {
      if (active) active.muted = !active.muted;
      return;
    }

    if ((e_code === 'KeyK') || (e_code === 'MediaPlayPause')) {
      const  toggle = active;
      if   (!toggle)  return;

      const  scroll = toggle === player;
      player_toggle_play(
        toggle,
        fullscreen_element ? false : 'controls',
        fullscreen_element ? false :  scroll);
      return;
    }

    if  (e_code === 'MediaStop') {
      const  tostop = active;
      if   (!tostop)  return;

      const  scroll = (tostop === player) && (tostop.readyState !== HTMLMediaElement.HAVE_NOTHING); // 0
      player_to_pause (tostop); // unconditionally, see there
      poster_to_show  (tostop, !'end', scroll);
      return;
    }

    if  (e_code !== 'KeyF') return;

    if  (fullscreen_element) {
         document.exitFullscreen()
           .then (() => {})
           .catch(() => {});
         return;
    }

    if  (player) {
         player.requestFullscreen()
           .then (() => {})
           .catch(() => {});
    }
  };

  document.onkeydown = event => {
    if  (kbm(event) && !event.shiftKey) return;

    if  ((event.key === 'Enter') || (event.key === ' ')) {
      if (event.shiftKey) return;

      const player = document.fullscreenElement;
      if  (!player || (player === event.target)) return;

      event.preventDefault();
      return;
    }

    const code_beg = (event.code === 'Digit0') || (event.code === 'Numpad0');
    const code_cp  = (event.code === 'Comma' ) || (event.code === 'Period' );
    const code_jl  = (event.code === 'KeyJ'  ) || (event.code === 'KeyL'   );

    if  (!code_beg && !code_cp && !code_jl) return;

    const player =  player_most_visible();
    if  (!player || player.ended || !player.duration || player.seeking) return;

    if  (!player.paused && code_cp) return;

    let   time   =  player.currentTime;

    const ofs_cp =   event.shiftKey ?  0.5 : 1 / 30;
    const ofs_jl =   event.shiftKey ? 30   : 5;

    switch (event.code) {
      case 'Digit0' :
      case 'Numpad0':
        if (player.id.startsWith("coll")) {
          const   curr  = get_song_curr(player);
          if    (!curr) return;

          const { song, data_key: coll_key } = curr;

          time  = coll_data[coll_key].song_begins[song.id];
        }
        else {
          time  = 0;
        }
        break;

      case 'Comma'  : time = Math.max(time - ofs_cp, 0);               break;
      case 'Period' : time = Math.min(time + ofs_cp, player.duration); break;

      case 'KeyJ'   : time = Math.max(time - ofs_jl, 0);               break;
      case 'KeyL'   : time = Math.min(time + ofs_jl, player.duration); break;
    }

    if (player.currentTime !== time) {
        player.currentTime =   time;
    }
  };
}

function init() {
  document.querySelectorAll('pre[id]').forEach(pre_list => {
    const coll_match = pre_list.id.match(/^coll(.*?)-song-list$/);
    if   (coll_match) { coll_init(coll_match[1]); return; }

    const item_match = pre_list.id.match(/^item(.*?)-song-list$/);
    if   (item_match) { item_init(item_match[1]); return; }
  });

  document.querySelectorAll('[id^="sing"][id$="-song-player"]').forEach(sing_list => {
    const sing_match = sing_list.id.match(/^sing(.*?)-song-player$/);
    if   (sing_match) sing_init(sing_match[1]);
  });

  video_init();
}

/* Songs x Times */

function coll_is_time_in_song(time, song_id, coll_key) {
  const  song_time       =  coll_data[coll_key].song_begins[song_id];
  if    (song_time      === undefined) return false;
  if    (song_time       >  time)      return false;

  const  song_id_next    =  get_song_id_next(song_id, "coll", coll_key);
  if   (!song_id_next)                 return true;

  const  song_time_next  =  coll_data[coll_key].song_begins[song_id_next];
  if    (song_time_next === undefined) return true;
  if    (song_time_next  >  time)      return true;

  return false;
}

/*
//
function coll_is_time_in_song_test() {
  const coll_key  = ""; // "", '2', '3'
  const songs     = coll_data[coll_key].song_order.length;
  const magic     = 0.945; // cs:1.001 cs2:1.010 cs3:1.009 rr:1.004 ly:0.945
  const divisor   = coll_data[coll_key].duration * magic;
  const test_beg  = 0;
  const test_end  = coll_data[coll_key].duration + 60;
  const test_tick = 0.001;
  let   tests     = 0;
  let   ok_0      = 0;
  let   ok_1m     = 0;
  let   ok_1p     = 0;
  let   ok_2m     = 0;
  let   ok_2p     = 0;
  let   ok_3m     = 0;
  let   ok_3p     = 0;
  let   no        = 0;

  for(let t = test_beg; t < test_end; t += test_tick) {
    let song_num = Math.floor((t * songs) / divisor);
    if (song_num > (songs - 1)) {
        song_num = (songs - 1); } // if beyond

    if     (coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num    ], coll_key)) { ok_0++;  }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num - 1], coll_key)) { ok_1m++; }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num + 1], coll_key)) { ok_1p++; }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num - 2], coll_key)) { ok_2m++; }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num + 2], coll_key)) { ok_2p++; }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num - 3], coll_key)) { ok_3m++; }
    else if(coll_is_time_in_song(t, coll_data[coll_key].song_order[song_num + 3], coll_key)) { ok_3p++; }
    else { no++; }

    tests++;
  }
  alert(tests + ' tests: ' +
    ok_3m + ' <3< ' + ok_2m + ' <2< ' + ok_1m + ' <1< ' +
    ok_0  + ' >1> ' + ok_1p + ' >2> ' + ok_2p + ' >3> ' + ok_3p + ' and ' + no + ' no');
}
//
*/

// key is coll_key or item_key
function  get_song_id_random(song_id, player_type, key) {
  if    (!song_id) return null;

  let     song_list = null;

  switch (player_type) {
    case "coll": song_list =             coll_data[key].song_order;       break;
    case "item": song_list = Object.keys(item_data[key].song_file_names); break;
  }

  if    (!song_list) return null;

  const   count      = song_list.length;
  if     (count      <  2) return null;

  const   curr_idx   = song_list.indexOf(song_id);
  if     (curr_idx === -1) return null;

  let     rand_idx   = Math.floor(Math.random() * (count - 1));
  if     (rand_idx  >= curr_idx)  rand_idx++;

  return  song_list[rand_idx];
}

// key is coll_key or item_key
function get_song_id_step(song_id, player_type, key, step) {
  if (!song_id) return null;

  if (player_type === "coll") {
    const  coll_key          = key;
    const  song_order        = coll_data[coll_key].song_order;

    const  song_id_num       = song_order.indexOf(song_id);
    if    (song_id_num     === -1) return null;

    const  song_id_num_step  = song_id_num + step;
    if   ((song_id_num_step  < 0) || (song_id_num_step >= song_order.length)) return null;

    const  song_id_step      = song_order[song_id_num_step];
    return song_id_step;
  }

  if (player_type === "item") {
    const  item_key          = key;

    const  song_id_match     = song_id.match(/^(item.*?-)(\d+)$/); // song_id format: item?-#
    if   (!song_id_match)    return null;

    const  song_id_num       = song_id_match[2];
    const  song_id_num_step  = String(parseInt(song_id_num, 10) + step).padStart(song_id_num.length, '0');
    const  song_id_step      = song_id_match[1] + song_id_num_step;

    if   (!item_data[item_key].song_file_names[song_id_step]) return null;

    return song_id_step;
  }

  return null;
}

//       get_song_id_prev(song_id, player_type, key) { return get_song_id_step(song_id, player_type, key, -1); }
function get_song_id_next(song_id, player_type, key) { return get_song_id_step(song_id, player_type, key, +1); }

function get_item_next (song_id,  item_key, no_random) {
  const item_data_key = item_data[item_key];

  if  (!item_data_key.random_next || no_random) return get_song_id_next(song_id, "item", item_key);

  return get_song_id_random(song_id, "item", item_key);
}

// key is coll_key or item_key
function get_song_id_curr(player, player_type, key) {
  if(!player) return null;

  if(player_type === "coll") {
    const coll_key = key;
    const player_time = player.currentTime;
    const songs    = coll_data[coll_key].song_order.length;
    const divisor  = coll_data[coll_key].duration * coll_data[coll_key].du_magic; // for magic see above
    let   song_num = Math.floor((player_time * songs) / divisor);
    if   (song_num > (songs - 1)) {
          song_num = (songs - 1); } // if beyond

    if(coll_is_time_in_song(player_time,
             coll_data[coll_key].song_order[song_num], coll_key)) {
      return coll_data[coll_key].song_order[song_num];
    }

    // off == 1..2 is usually enough, see above

    for(let off = 1; ((song_num - off) >= 0) || ((song_num + off) <= (songs - 1)); off++) {
      const lower = song_num - off;
      if   (lower >= 0) {
        if (coll_is_time_in_song(player_time,
                 coll_data[coll_key].song_order[lower], coll_key)) {
          return coll_data[coll_key].song_order[lower];
        }
      }

      const upper = song_num + off;
      if   (upper <= (songs - 1)) {
        if (coll_is_time_in_song(player_time,
                 coll_data[coll_key].song_order[upper], coll_key)) {
          return coll_data[coll_key].song_order[upper];
        }
      }
    }

    return null;
  }

  if(player_type === "item") {
    const item_key = key;
    const player_src = player.currentSrc;
    const song_file_name = player_src.substring(item_data[item_key].song_root.length);
    if  (!song_file_name) return null;

    const  song_id = item_data[item_key].file_name_songs[song_file_name];
    return song_id;
  }

  return null;
}

/* State Marking Logic */

function cap_first(str) {
  return str.at(0).toUpperCase() + str.slice(1);
}

function low_first(str) {
  return str.at(0).toLowerCase() + str.slice(1);
}

function set_player_state(pl, song_id, state) {
  const           coll_key = ""; // not implemented for others
  if  (!coll_data[coll_key].buttons) return;

  const song = document.getElementById(song_id);
  if  (!song) return;

  const buttons = song.querySelectorAll('span[role="button"]');
  if  (!buttons.length) return;

  const button_index = { 'v': 0, 'a': 1, 'b': 2 }[pl]; // map 'v' / 'a' / 'b' to 0 / 1 / 2
  if   (button_index === undefined) return;

  const button = buttons[button_index];
  if  (!button) return;

  const text_cur = button.textContent;
  const text_new = state === "cap"
                 ? cap_first(text_cur)
                 : state === "low"
                 ? low_first(text_cur)
                 :           text_cur;

  if(text_cur !== text_new) {
    button.textContent = text_new;
  }
}

function set_song_state(song_id, state) {
  const song = document.getElementById(song_id);
  if  (!song) return;
  if       (state ===     "played") {
    song.classList.add   ("played");
    song.classList.remove("paused");
  } else if(state ===     "paused") {
    song.classList.add   ("paused");
    song.classList.remove("played");
  }
}

function clr_song_state(song_id, state) {
  const song = document.getElementById(song_id);
  if  (!song) return;
  if       (state ===     "played") {
    song.classList.remove("played");
  } else if(state ===     "paused") {
    song.classList.remove("paused");
  }
}

/* State Transition Logic */

function traverse_player_states(player_songs, player_songs_curr) {
  for(const pl in player_songs) // traverse stored player song_ids
  {
    if(!player_songs_curr[pl]) // stored player is not currently available
    {
      set_player_state(pl, player_songs[pl], "low"); // clear its state

      delete player_songs[pl]; // delete not available player
    }
    else // stored player is set on some current song_id
    {
      if(player_songs    [pl] !== player_songs_curr[pl]) // player's current song_id changed
      {
         set_player_state(pl,     player_songs     [pl], "low"); // clear old
         set_player_state(pl,     player_songs_curr[pl], "cap"); // mark  new

         player_songs    [pl]   = player_songs_curr[pl]; // store changed song_id
      }
      else // the same song_id, already marked, do nothing
      {
      }
      delete player_songs_curr[pl]; // delete processed current song_id
    }
  }

  for(const pl in player_songs_curr) // traverse remaining (new) current players
  {
    player_songs    [pl] = player_songs_curr[pl]; // store player's new song_id
    set_player_state(pl,   player_songs_curr[pl], "cap"); // mark it

    delete player_songs_curr[pl]; // deletion not needed, just for clarity
  }
}

function traverse_song_states(song_states, song_states_curr) {
  for(const song_id in song_states) // traverse stored song states
  {
    if(!song_states_curr[song_id]) // stored song_id not in any current player
    {
      clr_song_state(song_id, song_states[song_id]); // clear it

      delete song_states[song_id]; // delete not needed stored state
    }
    else // stored song_id present in some current player
    {
      if(song_states   [song_id] !== song_states_curr[song_id])  // current state changed
      {
         set_song_state(song_id,     song_states_curr[song_id]); // mark it
         song_states   [song_id]   = song_states_curr[song_id];  // store new state
      }
      else // the same state, already marked, do nothing
      {
      }
      delete song_states_curr[song_id]; // delete processed current state
    }
  }

  for(const song_id in song_states_curr) // traverse remaining (new) current states
  {
    song_states   [song_id] = song_states_curr[song_id];  // store new state
    set_song_state(song_id,   song_states_curr[song_id]); // mark it

    delete song_states_curr[song_id]; // deletion not needed, just for clarity
  }
}

/* Coll */

function coll_update_player_song_states(coll_key) {
  const coll_data_key = coll_data[coll_key];
  const player_els    = coll_data_key.player_els;

  const coll_player_songs_curr = {};
  const coll_song_states_curr  = {};

  for (const pl in player_els) {
    const player = player_els[pl];

    player_check_network(player);

    const song_id = get_song_id_curr(player, "coll", coll_key);
    if  (!song_id)  continue;

    coll_player_songs_curr[pl] = song_id; // ['v' / 'a' / 'b']

    const state = player.paused ? "paused" : "played";

    if (!coll_song_states_curr[song_id] || (state === "played")) {
         coll_song_states_curr[song_id]  =  state;
    }
  }

  const vs_prev = coll_data_key.player_songs['v'];
  const vs_curr = coll_player_songs_curr    ['v'];

  if  ((vs_prev && vs_curr) && (vs_prev !== vs_curr)) scroll_to_view(player_els['v']);

  traverse_player_states(coll_data_key.player_songs, coll_player_songs_curr);
  traverse_song_states  (coll_data_key.song_states,  coll_song_states_curr );
}

function coll_check_video_ended(coll_key) {
  const player = coll_data[coll_key].player_els['v'];
  if  (!player)  return;
  if  (!player.ended) return;

  setTimeout(poster_to_show, timer_tick_interval, player, 'end'); // give slack for end credits and song state showing
}

/* Item */

function item_update_song_states  (item_key) {
  const  item_data_key = item_data[item_key];
  const  player        = item_data_key.player;

  const  item_song_states_curr = {};

  if (player) {
    const song_id = get_song_id_curr(player, "item", item_key);
    if   (song_id) {
      item_song_states_curr[song_id] = player.paused ? "paused" : "played";
    }
  }

  traverse_song_states(item_data_key.song_states, item_song_states_curr);
}

function item_update_song_cover   (item_key) {
  const  item_data_key = item_data[item_key];

  const  cover  = item_data_key.cover;
  if   (!cover)   return;

  const  player = item_data_key.player;
  if   (!player)  return;

  const song_id = get_song_id_curr(player, "item", item_key);
  if  (!song_id)  return;

  const song_id_match = song_id.match(/^(item.*?-)(\d+)$/); // song_id format: item?-#
  if  (!song_id_match)  return;

  const song_id_num = song_id_match[2];

  const cover_tmplt = cover.getAttribute("data-cover");
  const cover_regex = /#/;
  if  (!cover_regex.test(cover_tmplt)) return;

  const cover_url_base = cover_tmplt.replace(cover_regex, song_id_num);
  const cover_url_avif = cover_url_base + ".avif";
  const cover_url_jpg  = cover_url_base + ".jpg";

  const cover_a =   cover.querySelector('a');
  if   (cover_a && !cover_a.href.endsWith(cover_url_jpg)) { // href is expanded
                    cover_a.href        = cover_url_jpg;
  }

  const cover_source =   cover.querySelector('source[type="image/avif"]');
  if   (cover_source && !cover_source.srcset.endsWith(cover_url_avif)) { // srcset as written, endsWith for Wayback
                         cover_source.srcset        = cover_url_avif;
  }

  const cover_img =   cover.querySelector('img');
  if   (cover_img && !cover_img.src.endsWith(cover_url_jpg)) { // src is expanded
                      cover_img.src        = cover_url_jpg;
  }
}

function item_update_time_current (item_key) {
  const  item_data_key = item_data[item_key];

  const  time_span     = item_data_key.time_span;
  if   (!time_span)    return;

  const  player        = item_data_key.player;
  if   (!player)       return;

  const  song_to_start = item_data_key.song_to_start;
  const  song_id       = song_to_start || get_song_id_curr(player, "item", item_key);
  if   (!song_id)      return;

  const  current_time  = item_data_key.song_base_time[song_id] + (song_to_start ? 0 : player.currentTime);
  const  current_hms   = make_hms(current_time);

  const  time_span_text    =  time_span.textContent;   // [R ]hh:mm:ss / HH:MM:SS
  const  time_span_current = (item_data_key.random_next ? "R " : "")   + current_hms + time_span_text.slice(-11);

  if    (time_span_text      !== time_span_current) {
         time_span.textContent = time_span_current;
  }
}

function item_player_transitions  (item_key) {
  const  item_data_key = item_data[item_key];

  const  player = item_data_key.player;
  if   (!player)  return;

  const song_id = get_song_id_curr(player, "item", item_key);

  const song_to_start = item_data_key.song_to_start;
  if   (song_to_start) {
        item_data_key     .song_to_start = null;
    if (song_id) goto_song(song_to_start);
    return;
  }
                             // HTMLMediaElement.NETWORK_NO_SOURCE // 3
  if  ( player.paused) {     // HTMLMediaElement.NETWORK_LOADING   // 2
    if (player.networkState === HTMLMediaElement.NETWORK_IDLE) {   // 1
        item_data_key.player_running = false;
    }
  } else { // played
    item_data_key.player_running = true;
    player_check_network(player);
  }

  if (!song_id) return;
  if (item_data_key.song_states[song_id] !== "paused") return;

  const no_source = player.networkState === HTMLMediaElement.NETWORK_NO_SOURCE; // 3

  if (player.ended || (player.paused && no_source && item_data_key.player_running)) {
    const       song_id_next = get_item_next(song_id, item_key, no_source);
    if         (song_id_next) {
      goto_song(song_id_next);
    } else {
      poster_to_show(player, 'end');
    }
  }
}

/* Timer */

function coll_timer_logic(coll_key) {
  if(!coll_data[coll_key].present) return;

  coll_update_player_song_states(coll_key);
  coll_check_video_ended        (coll_key);
}

function item_timer_logic(item_key) {
  if(!item_data[item_key].present) return;
  if((Date.now() - item_data[item_key].player_load_time) <= timer_tick_interval) return;

  item_player_transitions (item_key);
  item_update_song_states (item_key);
  item_update_song_cover  (item_key);
  item_update_time_current(item_key);
}

function sing_timer_logic(sing_key) {
  const player = document.getElementById('sing' + sing_key + '-song-player');
  if  (!player) return;

  player_check_network(player);

  if  (!player.ended) return;
  poster_to_show(player, 'end');
}

function timer_logic() {
  for(let c = 0; c < coll_keys.length; c++) { // Coll Players
    coll_timer_logic(coll_keys[c]);
  }

  for(let i = 0; i < item_keys.length; i++) { // Item Players
    item_timer_logic(item_keys[i]);
  }

  for(let s = 0; s < sing_keys.length; s++) { // Sing Players
    sing_timer_logic(sing_keys[s]);
  }

  players_video.forEach(player => {
    if    (player === document.fullscreenElement) return;

    if    (player.paused) {
      if  (player.controls)
           player.controls = false;
    }
    else {     // played
      if (!player.controls)
           player.controls = true;
    }
  });
}

function timer_tick() {
  timer_logic();
  timer_defer();
}

function timer_defer() {
  setTimeout(timer_tick, timer_tick_interval);
}

/* Testing */

function test() {
  /*
  coll_is_time_in_song_test();
  */
}

// EOF






