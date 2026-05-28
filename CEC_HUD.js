$(function () {
    $('.avatar-frame').css('--avatar-frame-bg', 'url("img/avatar_frame_style1.png")');
    var NormalIMGPath = "img/normal.gif";

    var Editor_mode = false, EnableAvatarChange = true, AvatarShowType = 0, CoreBarShowType = 0, CECBarShowType = 0;
    var FADE_IDLE_MS = 15000;
    const LOW_PCT = 0.30, FULL_EPS = 1e-6;

    const _state = { hpPrevPct: undefined, mpPrevPct: undefined, spPrevPct: undefined, isSpecialFrame: false, sp_isDropping: false };
    let lastComboUpdateAt = 0, lastCECUpdateAt = 0, lastCoreUpdateAt = 0;
    var avatarLock = false, CustomPosition = {};
    let initialConfig = null;
    let spHideTimer = null; 
    let _currentAvatarSrc = null;

    const _domNodes = {};
    const getDom = (id) => _domNodes[id] || (_domNodes[id] = document.getElementById(id));

    function initBarDOM() {
        const hpBar = getDom("hpBar");
        if(hpBar) hpBar.innerHTML = `<div class="grid-empty hp-pattern"></div><div class="grid-active hp-pattern" id="hpBarActive" style="clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);"></div>`;
        
        const mpBar = getDom("mpBar");
        if(mpBar) mpBar.innerHTML = `<div class="grid-empty mp-pattern"></div><div class="grid-active mp-pattern" id="mpBarActive" style="clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);"></div>`;

        const attrBar = getDom("attrBar");
        if(attrBar) attrBar.innerHTML = `<div class="grid-empty unit-pattern fe-row"></div><div class="grid-active unit-pattern attr-color fe-row" id="attrBarActive" style="clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);"></div>`;

        const rageBar = getDom("rageBar");
        if(rageBar) rageBar.innerHTML = `<div class="grid-empty unit-pattern rg-row"></div><div class="grid-active unit-pattern rage-color rg-row" id="rageBarActive" style="clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);"></div>`;
    }
    initBarDOM();

    const styleTrackedIds = ["hpLabel", "mpLabel", "attrLabel", "rageLabel", "attrHud", "rageHud", "attrBarContainer", "rageBarContainer", "avatarFrame", "comboHud", "spRingLayer", "hpHud", "mpHud", "hpBarContainer", "mpBarContainer", "hptext", "mptext", "skilltext", "ragetext", "comboNum"];
    const layoutDefaults = {};
    styleTrackedIds.forEach(id => { const el = getDom(id); if (el) { layoutDefaults[id] = { transform: el.style.transform || '', width: el.style.width || '', height: el.style.height || '', fontSize: el.style.fontSize || '', top: el.style.top || '', left: el.style.left || '' }; } });
    const selectableElements = "#hpLabel, #mpLabel, #attrLabel, #rageLabel, #avatarFrame, #comboHud, #spRingLayer, #hpHud, #mpHud, #attrHud, #rageHud, #hptext, #mptext, #skilltext, #ragetext";
    styleTrackedIds.forEach(id => { CustomPosition[id] = {}; });
    $("#hudControls").hide();

    function updateFrameStyle(isSpecial) {
        if (_state.isSpecialFrame === isSpecial) return;
        const frameUrl = isSpecial ? 'url("img/avatar_frame_style1.gif")' : 'url("img/avatar_frame_style1.png")';
        document.querySelectorAll('.avatar-frame').forEach(el => el.style.setProperty('--avatar-frame-bg', frameUrl));
        _state.isSpecialFrame = isSpecial;
    }

    const hideDoms = (ids) => ids.forEach(id => { const el = getDom(id); if (el && el.style.display !== 'none') el.style.display = 'none'; });
    const showDoms = (ids) => ids.forEach(id => { const el = getDom(id); if (el && el.style.display !== 'block') el.style.display = 'block'; });

	setInterval(() => {
        const now = performance.now();
        if (!Editor_mode) {
            if (AvatarShowType == 0 && _state.avatar_frame_visible !== false) { hideDoms(["avatarFrame"]); _state.avatar_frame_visible = false; } 
            else if (AvatarShowType == 2 && _state.avatar_frame_visible !== true) { showDoms(["avatarFrame"]); _state.avatar_frame_visible = true; }

            if (CoreBarShowType == 0 && _state.core_zero_hidden !== true) { hideDoms(["hpHud", "hptext", "hpLabel", "mpHud", "mptext", "mpLabel", "spRingLayer"]); _state.hp_hud_visible = false; _state.mp_hud_visible = false; _state.sp_layer_visible = false; _state.core_zero_hidden = true; } 
            else if (CoreBarShowType == 2 && _state.core_two_shown !== true) { showDoms(["hpHud", "hptext", "hpLabel", "mpHud", "mptext", "mpLabel"]); _state.hp_hud_visible = true; _state.mp_hud_visible = true; _state.core_two_shown = true; _state.core_zero_hidden = false; }

            if (CECBarShowType == 0 && _state.cec_zero_hidden !== true) { hideDoms(["attrHud", "rageHud", "skilltext", "ragetext", "attrLabel", "rageLabel"]); _state.attr_hud_visible = false; _state.rage_hud_visible = false; _state.cec_zero_hidden = true; } 
            else if (CECBarShowType == 2 && _state.cec_two_shown !== true) { showDoms(["attrHud", "rageHud", "skilltext", "ragetext", "attrLabel", "rageLabel"]); _state.attr_hud_visible = true; _state.rage_hud_visible = true; _state.cec_two_shown = true; _state.cec_zero_hidden = false; }

            if (lastCoreUpdateAt && now - lastCoreUpdateAt >= FADE_IDLE_MS && CoreBarShowType == 1) { hideDoms(["hpHud", "hptext", "hpLabel", "mpHud", "mptext", "mpLabel", "spRingLayer"]); _state.hp_hud_visible = false; _state.mp_hud_visible = false; _state.sp_layer_visible = false; }
            if (lastCoreUpdateAt && now - lastCoreUpdateAt >= FADE_IDLE_MS && AvatarShowType == 1) { hideDoms(["avatarFrame"]); _state.avatar_frame_visible = false; }
            if (lastComboUpdateAt && now - lastComboUpdateAt >= FADE_IDLE_MS && _state.combo_visible !== false) { ComboReset(); }
            if (lastCECUpdateAt && now - lastCECUpdateAt >= FADE_IDLE_MS && CECBarShowType == 1) { hideDoms(["attrHud", "rageHud", "skilltext", "ragetext", "attrLabel", "rageLabel"]); _state.attr_hud_visible = false; _state.rage_hud_visible = false; }
        }
    }, 1000);

    window.updateCombo = (cnt) => {
        cnt = Number(cnt) || 0;
        if (cnt === 0) { ComboReset(); } else {
            if (!_state.combo_visible) { showDoms(['comboHud']); _state.combo_visible = true; }
            if (_state.combo_val !== cnt) { 
                let comboEl = getDom("comboNum"); 
                if(comboEl) { 
                    comboEl.textContent = cnt; 
                    comboEl.classList.remove("combo-pop"); 
                    void comboEl.offsetWidth; 
                    comboEl.classList.add("combo-pop");
                } 
                _state.combo_val = cnt; 
            }
            lastComboUpdateAt = performance.now();
        }
    };
    
    window.UpdateSpecialPoint = (json) => { const d = typeof json === 'string' ? JSON.parse(json) : json; applyBar("attr", d.cur, d.max); };
    window.UpdateRagePoint = (json) => { const d = typeof json === 'string' ? JSON.parse(json) : json; applyBar("rage", d.cur, d.max); };
    window.UpdateCorePoint = (json) => {
        const d = typeof json === 'string' ? JSON.parse(json) : json; const type = Number(d.type);
        if (type === 0) applyBar("hp", d.cur, d.max); else if (type === 1) applyBar("mp", d.cur, d.max); else if (type === 2) applyBar("sp", d.cur, d.max);
    };
    
    function ComboReset() { 
        if (_state.combo_val !== 0) { const el = getDom("comboNum"); if (el) el.textContent = 0; _state.combo_val = 0; }
        if(!Editor_mode && _state.combo_visible !== false) { hideDoms(['comboHud']); _state.combo_visible = false; }
    }

    const DASH_TOTAL_LEN = 282.74, DASH_SEGMENT_TOTAL = DASH_TOTAL_LEN / 9, DASH_GAP = 2, DASH_BAR = DASH_SEGMENT_TOTAL - DASH_GAP, DASH_CACHE = new Array(201);
    function getSegmentedDasharray(pct) {
        const step = Math.round(Math.max(0, Math.min(1, pct)) * 200);
        if (DASH_CACHE[step]) return DASH_CACHE[step];
        const targetLength = (step / 200) * DASH_TOTAL_LEN; let str = ""; let cur = 0; 
        for (let i = 0; i < 9; i++) {
            if (cur >= targetLength) str += "0 " + DASH_SEGMENT_TOTAL + " "; 
            else { let remain = targetLength - cur; if (remain >= DASH_BAR) str += DASH_BAR + " " + DASH_GAP + " "; else str += remain + " " + (DASH_SEGMENT_TOTAL - remain) + " "; }
            cur += DASH_SEGMENT_TOTAL;
        }
        DASH_CACHE[step] = str; return str;
    }

    function applyBar(key, cur, max) {
        cur = Number(cur) || 0; let parsedMax = Number(max);
        if (isNaN(parsedMax) || parsedMax <= 0) parsedMax = _state[`${key}MaxVal`] || (cur > 0 ? cur : 1);
        max = parsedMax;

        let pct = Math.max(0, Math.min(1, cur / max));
        const prev = _state[key + "PrevPct"];
        const valueChanged = (prev === undefined || Math.abs(prev - pct) > 0.0001);
        
        const layerDom = getDom(key + "RingLayer");
        
        if (valueChanged) {
            const activeLayer = getDom(key + "BarActive");
            if (activeLayer) {
                let maskPct = pct;
                
                if (key === 'hp') {
                    const filledCols = Math.round(pct * 60);
                    maskPct = (filledCols === 60) ? 1 : (filledCols > 0 ? (filledCols - 1) / 60 : 0);
                }
                else if (key === 'mp') {
                    const filledCols = Math.round(pct * 42);
                    if (filledCols === 0) maskPct = 0;
                    else if (filledCols === 42) maskPct = 1;
                    else {
                        const w = getDom("mpBarContainer").clientWidth || 320;
                        const partW = (w - 32) / 3;
                        const p = Math.floor((filledCols - 1) / 14);
                        const k = (filledCols - 1) % 14;
                        const px = p * (partW + 16) + k * (partW / 14) + (partW / 14 - 2);
                        maskPct = px / w;
                    }
                }
                else if (key === 'attr') {
                    const filledCols = Math.round(pct * 20);
                    if (filledCols === 0) maskPct = 0;
                    else if (filledCols === 20) maskPct = 1;
                    else {
                        const w = getDom("attrBarContainer").clientWidth || 156;
                        const u = (w + 4) / 10;
                        const mainIdx = Math.floor((filledCols - 1) / 2);
                        const subIdx = (filledCols - 1) % 2;
                        const solid = u - 4;
                        const col = (solid - 2) / 2;
                        const px = mainIdx * u + (subIdx === 0 ? col : solid);
                        maskPct = px / w;
                    }
                }
                else if (key === 'rage') {
                    const filledCols = Math.round(pct * 30);
                    if (filledCols === 0) maskPct = 0;
                    else if (filledCols === 30) maskPct = 1;
                    else {
                        const w = getDom("rageBarContainer").clientWidth || 236;
                        const u = (w + 4) / 15;
                        const mainIdx = Math.floor((filledCols - 1) / 2);
                        const subIdx = (filledCols - 1) % 2;
                        const solid = u - 4;
                        const col = (solid - 2) / 2;
                        const px = mainIdx * u + (subIdx === 0 ? col : solid);
                        maskPct = px / w;
                    }
                }

                if (_state[key + "LastMaskPct"] !== maskPct) {
                    const pctStr = (maskPct * 100) + "%";
                    const clipStr = `polygon(0 0, ${pctStr} 0, ${pctStr} 100%, 0 100%)`;
                    activeLayer.style.webkitClipPath = clipStr;
                    activeLayer.style.clipPath = clipStr;
                    _state[key + "LastMaskPct"] = maskPct;
                }
            }

            if (prev !== undefined && Math.abs(prev - pct) > 0.005) {
                const isDropping = pct < prev;
                if (key === 'sp') {
                    if (isDropping && !_state.sp_isDropping) { if (layerDom) layerDom.classList.add("is-dropping"); _state.sp_isDropping = true; } 
                    else if (!isDropping && _state.sp_isDropping) { if (layerDom) layerDom.classList.remove("is-dropping"); _state.sp_isDropping = false; }
                }
            }

            _state[key + "PrevPct"] = pct;
        } 

        if (key === 'hp' || key === 'mp') {
            const activeLayer = getDom(key + "BarActive");
            const isLow = pct <= LOW_PCT && pct > 0;
            if (_state[key + "_isLow"] !== isLow) { 
                if (activeLayer) { if (isLow) activeLayer.classList.add("is-low-anim"); else activeLayer.classList.remove("is-low-anim"); } 
                _state[key + "_isLow"] = isLow; 
            }
            if (pct >= 1 - FULL_EPS && prev !== undefined && prev < 1 - FULL_EPS) { 
                let triggered = false;
                if (activeLayer) { activeLayer.classList.remove("flash-full-anim"); triggered = true; } 
                
                if (triggered) {
                    void activeLayer.offsetWidth; 
                    if (activeLayer) { activeLayer.classList.add("flash-full-anim"); setTimeout(() => { if (activeLayer) activeLayer.classList.remove("flash-full-anim"); }, 420); }
                }
            }
            if (!Editor_mode && (CoreBarShowType == 2 || (CoreBarShowType == 1 && valueChanged))) {
                if (!_state[`${key}_hud_visible`]) { showDoms([key + "Hud", key + "text", key + "Label"]); [key + "Hud", key + "text", key + "Label"].forEach(id => { const el = getDom(id); if(el) el.style.opacity = 1; }); _state[`${key}_hud_visible`] = true; }
                if (valueChanged) lastCoreUpdateAt = performance.now();
            }
        } else if (key === 'sp') {
            const ring = getDom("spRingBar");
            if (ring && valueChanged) { let spPct = Math.round(pct * 200) / 200; if (_state.spLastDashPct !== spPct) { ring.style.strokeDasharray = getSegmentedDasharray(spPct); _state.spLastDashPct = spPct; } }
            const isLowRing = pct <= LOW_PCT && pct > 0;
            if (_state.sp_isLowRing !== isLowRing) { if (layerDom) { if (isLowRing) layerDom.classList.add("is-low-ring"); else layerDom.classList.remove("is-low-ring"); } _state.sp_isLowRing = isLowRing; }
            if (CoreBarShowType === 0 && !Editor_mode) {
                if (_state.sp_layer_visible !== false) { if(layerDom) layerDom.style.display = 'none'; if (layerDom && layerDom.classList.contains("ring-flash-full")) layerDom.classList.remove("ring-flash-full"); if(spHideTimer) { clearTimeout(spHideTimer); spHideTimer = null; } _state.sp_layer_visible = false; }
            } else {
                if (pct < 1 - FULL_EPS) {
                    if(spHideTimer) { clearTimeout(spHideTimer); spHideTimer = null; }
                    if (!_state.sp_layer_visible) { if(layerDom) { layerDom.style.transition = 'none'; layerDom.style.opacity = 1; layerDom.style.display = 'block'; } _state.sp_layer_visible = true; }
                    if (layerDom && layerDom.classList.contains("ring-flash-full")) layerDom.classList.remove("ring-flash-full");
                } else if (prev !== undefined && prev < 1 - FULL_EPS) {
                    if(spHideTimer) { clearTimeout(spHideTimer); spHideTimer = null; }
                    if (!_state.sp_layer_visible) { if(layerDom) { layerDom.style.transition = 'none'; layerDom.style.opacity = 1; layerDom.style.display = 'block'; } _state.sp_layer_visible = true; }
                    
                    if (layerDom) { 
                        layerDom.classList.remove("ring-flash-full"); 
                        void layerDom.offsetWidth; 
                        layerDom.classList.add("ring-flash-full");
                    }
                    spHideTimer = setTimeout(() => { 
                        if (_state.spPrevPct >= 1 - FULL_EPS && !Editor_mode) { 
                            if (layerDom && layerDom.classList.contains("ring-flash-full")) layerDom.classList.remove("ring-flash-full");
                            if (layerDom) { layerDom.style.transition = 'opacity 1.2s ease'; layerDom.style.opacity = 0; setTimeout(() => { if (!_state.sp_layer_visible && layerDom) layerDom.style.display = 'none'; }, 1200); }
                            _state.sp_layer_visible = false; 
                        } else { if (layerDom && layerDom.classList.contains("ring-flash-full")) layerDom.classList.remove("ring-flash-full"); } 
                    }, 1500);
                }
            }
            if (valueChanged) lastCoreUpdateAt = performance.now();
        } else if (key === 'attr' || key === 'rage') {
            const activeLayer = getDom(key + "BarActive");
            if (pct >= 1 - FULL_EPS && prev !== undefined && prev < 1 - FULL_EPS) { 
                if (activeLayer) { 
                    activeLayer.classList.remove("flash-full-anim"); 
                    void activeLayer.offsetWidth; 
                    activeLayer.classList.add("flash-full-anim"); 
                    setTimeout(() => { if (activeLayer) activeLayer.classList.remove("flash-full-anim"); }, 800); 
                } 
            }
            if (!Editor_mode && (CECBarShowType == 2 || (CECBarShowType == 1 && valueChanged))) {
                if (!_state[`${key}_hud_visible`]) {
                    showDoms([key + "Hud"]); const elHud = getDom(key + "Hud"); if(elHud) elHud.style.opacity = 1;
                    if (key === 'attr') { showDoms(["skilltext", "attrLabel"]); getDom("skilltext").style.opacity = 1; getDom("attrLabel").style.opacity = 1; }
                    if (key === 'rage') { showDoms(["ragetext", "rageLabel"]); getDom("ragetext").style.opacity = 1; getDom("rageLabel").style.opacity = 1; }
                    _state[`${key}_hud_visible`] = true;
                }
                if (valueChanged) lastCECUpdateAt = performance.now();
            }
        }
        
        let curVal = Math.round(cur), maxVal = Math.round(max);
        if (_state[`${key}CurVal`] !== curVal) { const curEl = getDom(`${key}Cur`); if (curEl) curEl.textContent = curVal; _state[`${key}CurVal`] = curVal; }
        if (_state[`${key}MaxVal`] !== maxVal) { const maxEl = getDom(`${key}Max`); if (maxEl) maxEl.textContent = maxVal; _state[`${key}MaxVal`] = maxVal; }
        
        if (valueChanged) {
            if (key === 'hp' && pct < prev && EnableAvatarChange) {
                if (_currentAvatarSrc === null) { const img = getDom("avatarImg"); if(img) _currentAvatarSrc = img.getAttribute("src") || ""; }
                if (!(_currentAvatarSrc || "").includes("img/hurt/")) {
                    setAvatarSrcFade("img/hurt/" + (Math.floor(Math.random() * 19) + 1) + ".gif");
                    updateFrameStyle(true); avatarLock = true;
                    setTimeout(() => { avatarLock = false; avatarCheck(); }, 900);
                }
            } else { avatarCheck(); }
        }
    }

    function setAvatarSrcFade(newSrc, dur = 100) {
        if (_currentAvatarSrc === newSrc) return;
        _currentAvatarSrc = newSrc; const img = getDom("avatarImg"); if (!img) return;
        img.style.transition = `opacity ${dur}ms ease-in-out`; img.style.opacity = 0;
        setTimeout(() => { img.onload = () => { img.style.opacity = 1; img.onload = null; }; img.src = newSrc; if (img.complete) { img.style.opacity = 1; img.onload = null; } }, dur);
    }

    function avatarCheck() {
        if (avatarLock || !EnableAvatarChange) return;
        var hppct = _state.hpPrevPct !== undefined ? _state.hpPrevPct : 1, mppct = _state.mpPrevPct !== undefined ? _state.mpPrevPct : 1, sppct = _state.spPrevPct !== undefined ? _state.spPrevPct : 1;
        if (_currentAvatarSrc === null) { const img = getDom("avatarImg"); if(img) _currentAvatarSrc = img.getAttribute("src") || ""; }
        var CurSrc = _currentAvatarSrc || "";
        if (hppct > LOW_PCT && mppct > LOW_PCT && sppct > LOW_PCT) { if (!CurSrc.includes(NormalIMGPath)) { setAvatarSrcFade(NormalIMGPath); updateFrameStyle(false); } } 
        else {
            if (hppct <= LOW_PCT) { if (!CurSrc.includes("img/lowhp/")) { setAvatarSrcFade("img/lowhp/" + (Math.floor(Math.random() * 8) + 1) + ".gif"); updateFrameStyle(true); } } 
            else if (mppct <= LOW_PCT) { if (!CurSrc.includes("img/lowmp/")) { setAvatarSrcFade("img/lowmp/" + (Math.floor(Math.random() * 9) + 1) + ".gif"); updateFrameStyle(false); } } 
            else if (sppct <= LOW_PCT) { if (!CurSrc.includes("img/lowsp/")) { setAvatarSrcFade("img/lowsp/" + (Math.floor(Math.random() * 7) + 1) + ".gif"); updateFrameStyle(false); } }
        }
    }

    let isSelecting = false, startX, startY;
    const $selectionBox = $('<div class="selection-box" style="display:none;"></div>').appendTo('body');
    $(document).on('mousedown', function(e) {
        if (!Editor_mode || e.which !== 1) return; if ($(e.target).closest(selectableElements + ', .hud-controls, .ui-resizable-handle').length > 0) return;
        isSelecting = true; startX = e.clientX; startY = e.clientY; $selectionBox.css({ left: startX, top: startY, width: 0, height: 0 }).show();
        if (!e.shiftKey) $(selectableElements).removeClass('hud-selected');
    });
    $(document).on('mousemove', function(e) {
        if (!isSelecting) return;
        const currentX = e.clientX, currentY = e.clientY, x = Math.min(startX, currentX), y = Math.min(startY, currentY), w = Math.abs(startX - currentX), h = Math.abs(startY - currentY);
        $selectionBox.css({ left: x, top: y, width: w, height: h }); const boxRect = $selectionBox[0].getBoundingClientRect();
        $(selectableElements).each(function() { const elRect = this.getBoundingClientRect(); const intersect = !(boxRect.right < elRect.left || boxRect.left > elRect.right || boxRect.bottom < elRect.top || boxRect.top > elRect.bottom); if (intersect) $(this).addClass('hud-selected'); else if (!e.shiftKey) $(this).removeClass('hud-selected'); });
    });
    $(document).on('mouseup', function(e) { if (isSelecting) { isSelecting = false; $selectionBox.hide(); } });
    $(selectableElements).draggable({
        start: function(e, ui) { if (!$(this).hasClass('hud-selected')) { $(selectableElements).removeClass('hud-selected'); $(this).addClass('hud-selected'); } window.currentDragGroup = $('.hud-selected').filter(function() { return $(this).parents('.hud-selected').length === 0; }); window.currentDragGroup.each(function() { $(this).data('origPos', $(this).position()); }); },
        drag: function(e, ui) { const dy = ui.position.top - ui.originalPosition.top, dx = ui.position.left - ui.originalPosition.left; window.currentDragGroup.not(this).each(function() { const orig = $(this).data('origPos'); $(this).css({ top: orig.top + dy, left: orig.left + dx }); }); },
        stop: function(e, ui) { window.currentDragGroup.each(function() { const id = $(this).attr("id"); if (id) { CustomPosition[id].top = parseFloat($(this).css('top')); CustomPosition[id].left = parseFloat($(this).css('left')); } }); }
    });
    $(".bar-container").resizable({ aspectRatio: true, stop: function(e, ui) { const id = $(this).attr("id"); CustomPosition[id] = CustomPosition[id] || {}; CustomPosition[id].width = ui.size.width; CustomPosition[id].height = ui.size.height; } }).rotatable({ rotate: function(event, ui) { if(ui.angle.mouseStart == null) { const id = $(this).attr("id"); CustomPosition[id] = CustomPosition[id] || {}; CustomPosition[id].angle = ui.angle.current; } }, stop: function(e, ui) { const id = $(this).attr("id"); CustomPosition[id] = CustomPosition[id] || {}; CustomPosition[id].angle = ui.angle.current; }, snap: true });
    
    $('#spRingLayer, #avatarFrame, .bar-container').on('mousewheel DOMMouseScroll', function(e) { if (!Editor_mode) return; e.preventDefault(); var delta = (e.originalEvent.wheelDelta || -e.originalEvent.detail) > 0 ? 1.1 : 0.9; var newW = $(this).width() * delta, newH = $(this).height() * delta; $(this).css({ width: newW, height: newH }); var id = $(this).attr("id"); if(id) { CustomPosition[id] = CustomPosition[id] || {}; CustomPosition[id].width = newW; CustomPosition[id].height = newH; } });
    
    $('.core-text, #comboHud').on('mousewheel DOMMouseScroll', function(e) {
        if (!Editor_mode) return; e.preventDefault(); 
        var delta = (e.originalEvent.wheelDelta || -e.originalEvent.detail) > 0 ? 1.1 : 0.9; 
        var id = $(this).attr("id");
        if (id === 'comboHud') { 
            var currentSize = CustomPosition['comboHud']?.fontSize || parseFloat($('#comboNum').css('font-size')) || 60; 
            var newSize = currentSize * delta; 
            if (newSize < 10) newSize = 10; 
            if (newSize > 300) newSize = 300; 
            $('#comboHud .combo-num').css('font-size', newSize + 'px'); 
            CustomPosition['comboHud'] = CustomPosition['comboHud'] || {}; 
            CustomPosition['comboHud'].fontSize = newSize; 
        } 
        else { 
            var currentSize = parseFloat($(this).css('font-size')) || 14; 
            var newSize = currentSize * delta; 
            if (newSize < 8) newSize = 8; 
            if (newSize > 100) newSize = 100; 
            $(this).css('font-size', newSize + 'px'); 
            if(id) { CustomPosition[id] = CustomPosition[id] || {}; CustomPosition[id].fontSize = newSize; } 
        }

        var displayStr = this.style.display;
        this.style.display = 'none';
        this.offsetHeight;
        this.style.display = displayStr;
    });

    $("#btnApplyHud").click(() => { initialConfig = JSON.stringify(CustomPosition); window.updateLayout(initialConfig); });
    $("#btnResetHud").click(() => { if (initialConfig) { window.readLayoutSetting(initialConfig); } else { location.reload(); } });
    window.readLayoutSetting = (j) => {
        initialConfig = j; const l = JSON.parse(j);
        if (l.attrBar) { l.attrBarContainer = l.attrBar; delete l.attrBar; } if (l.rageBar) { l.rageBarContainer = l.rageBar; delete l.rageBar; }
        CustomPosition = {};
        styleTrackedIds.forEach(id => { 
            if (id !== "comboNum") CustomPosition[id] = {}; 
            const $el = $("#" + id); 
            if ($el.length && layoutDefaults[id]) { 
                $el.css({ 'transform': layoutDefaults[id].transform, 'width': layoutDefaults[id].width, 'height': layoutDefaults[id].height, 'font-size': layoutDefaults[id].fontSize, 'top': layoutDefaults[id].top, 'left': layoutDefaults[id].left }); 
                if (id === 'comboHud') {
                    $("#comboHud .combo-num").css('font-size', ''); 
                }
            } 
        });
        $.extend(true, CustomPosition, l); 
        $.each(l, (k, r) => { let css = {}; $.each(r, (n, v) => { if(['top','left','width','height'].includes(n)) css[n] = v + "px"; if(n === 'angle') { css.transform = "rotate(" + v + "rad)"; } if(n === 'fontSize') { if (k === 'comboHud') { $("#comboHud .combo-num").css('font-size', v + "px"); } else { css['font-size'] = v + "px"; } } }); $("#" + k).css(css); if (r.angle !== undefined) { try { let rotData = $("#" + k).data("ui-rotatable"); if (rotData) { rotData.elementCurrentAngle = r.angle; } $("#" + k).rotatable("angle", r.angle); } catch(e) {} } });
    };
    window.ToggleditorMode = (v) => { 
        Editor_mode=(v!=0); $("#hudControls").toggle(Editor_mode); 
        if(Editor_mode) { showDoms(["comboHud", "avatarFrame", "hpHud", "mpHud", "hptext", "mptext", "hpLabel", "mpLabel", "attrHud", "rageHud", "skilltext", "ragetext", "attrLabel", "rageLabel", "spRingLayer"]); _state.avatar_frame_visible = true; _state.hp_hud_visible = true; _state.mp_hud_visible = true; _state.sp_layer_visible = true; _state.attr_hud_visible = true; _state.rage_hud_visible = true; _state.combo_visible = true; } 
        else { if (AvatarShowType == 0) { hideDoms(["avatarFrame"]); _state.avatar_frame_visible = false; } if (CoreBarShowType == 0) { hideDoms(["hpHud", "hptext", "hpLabel", "mpHud", "mptext", "mpLabel", "spRingLayer"]); _state.hp_hud_visible = false; _state.mp_hud_visible = false; _state.sp_layer_visible = false; } if (CECBarShowType == 0) { hideDoms(["attrHud", "rageHud", "skilltext", "ragetext", "attrLabel", "rageLabel"]); _state.attr_hud_visible = false; _state.rage_hud_visible = false; } $(selectableElements).removeClass('hud-selected'); if (_state.combo_val === 0 || _state.combo_val === undefined) { hideDoms(["comboHud"]); _state.combo_visible = false; } }
    };
    window.ToggleAvatarChange = (v) => { EnableAvatarChange=(v!=0); };
    window.PassShowType = (j) => { const d=JSON.parse(j); AvatarShowType=Number(d.AvatarShowType); CoreBarShowType=Number(d.CoreBarShowType); CECBarShowType=Number(d.CECBarShowType); FADE_IDLE_MS=Number(d.FadeTime); _state.core_zero_hidden = false; _state.core_two_shown = false; _state.cec_zero_hidden = false; _state.cec_two_shown = false; };
});