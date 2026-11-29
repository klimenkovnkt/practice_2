const CONFIG = {
  experiment_id: "h37fQ4xxQEFD",
  stimuliDir: "images/",
  trainSrc: "images/dogs_target.png",
  trainTrials: 3,
  trainWidthMM: 22,
  IMG_Y: 5,
  LINE_Y: -55, LINE_X0: -95, LINE_X1: -10, LINE_TH: 3,
  STOP_X0: -95, STOP_X1: -94.5, STOP_H: 10, STOP_TH: 0.5,
  MARK_H: 10, MARK_TH: 0.5,
  ZONE_X0: -94.5, ZONE_X1: -10, ZONE_Y0: -62, ZONE_Y1: -48,
  CALIB_MM: 100,
  NATIVE_PX_PER_MM: 5
};

function createTrial(params) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function() {
      const label = params.showTraining ?
        '<div style="position:absolute;top:20px;left:50%;transform:translateX(-50%);font-size:24px;font-weight:bold;color:#666;">ТРЕНИРОВКА</div>' : '';
      return `${label}
        <div style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;user-select:none;background:#fff;">
          <img id="stim-img" src="${params.src}" style="position:absolute;visibility:hidden;">
          <svg id="line-svg" style="position:absolute;left:0;top:0;width:100%;height:100%;cursor:crosshair;"></svg>
        </div>`;
    },
    choices: "NO_KEYS",
    trial_duration: null,
    on_load: function() {
      // Адаптивное масштабирование для маленьких экранов
      const screenHeight = window.innerHeight;
      const screenWidth = window.innerWidth;
      let adaptiveScale = 1.0;
      
      // Если экран меньше 700px по высоте, уменьшаем масштаб
      if (screenHeight < 700) {
        adaptiveScale = screenHeight / 700;
      }
      // Если экран узкий, тоже уменьшаем
      if (screenWidth < 900) {
        adaptiveScale = Math.min(adaptiveScale, screenWidth / 900);
      }
      
      const k = SCALE * adaptiveScale;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const X = (x) => cx + x * k;
      const Y = (y) => cy - y * k;

      const svg = document.querySelector("#line-svg");
      const img = document.querySelector("#stim-img");

      function rect(x_mm, w_mm, y_top_mm, h_mm) {
        const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        r.setAttribute("x", X(x_mm));
        r.setAttribute("y", Y(y_top_mm));
        r.setAttribute("width", w_mm * k);
        r.setAttribute("height", h_mm * k);
        r.setAttribute("fill", "#000");
        svg.appendChild(r);
        return r;
      }

      let response = null, markRect = null, nClicks = 0;
      const t0 = performance.now();

      img.onload = function() {
        let w, h;
        if (params.width_mm) {
          w = params.width_mm * k;
          h = w * (img.naturalHeight / img.naturalWidth);
        } else {
          const scale = k / CONFIG.NATIVE_PX_PER_MM;
          w = img.naturalWidth * scale;
          h = img.naturalHeight * scale;
        }
        img.style.width = w + "px";
        img.style.height = h + "px";
        img.style.left = (cx - w / 2) + "px";
        img.style.top = (cy - CONFIG.IMG_Y * k - h / 2) + "px";
        img.style.visibility = "visible";
        rect(CONFIG.LINE_X0, CONFIG.LINE_X1 - CONFIG.LINE_X0, CONFIG.LINE_Y + CONFIG.LINE_TH / 2, CONFIG.LINE_TH);
        rect(CONFIG.STOP_X0, CONFIG.STOP_X1 - CONFIG.STOP_X0, CONFIG.LINE_Y + CONFIG.STOP_H / 2, CONFIG.STOP_H);
      };

      svg.addEventListener("mousedown", function(e) {
        const x_mm = (e.clientX - cx) / k;
        const y_mm = (cy - e.clientY) / k;
        if (x_mm < CONFIG.ZONE_X0 || x_mm > CONFIG.ZONE_X1) return;
        if (y_mm < CONFIG.ZONE_Y0 || y_mm > CONFIG.ZONE_Y1) return;
        response = x_mm - CONFIG.LINE_X0;
        nClicks++;
        if (markRect) markRect.remove();
        markRect = rect(x_mm - CONFIG.MARK_TH, CONFIG.MARK_TH, CONFIG.LINE_Y + CONFIG.MARK_H / 2, CONFIG.MARK_H);
      });

      function onKey(e) {
        if (e.code !== "Space") return;
        e.preventDefault();
        if (response === null) return;
        document.removeEventListener("keydown", onKey);
        jsPsych.finishTrial({
          trial_kind: "image-line-response",
          block: params.block,
          stimulus: params.src,
          filename: params.filename || null,
          target: params.target || null,
          context: params.context || null,
          set: params.set || null,
          inducer_size: params.inducer_size || null,
          train_width: params.train_width === undefined ? null : params.train_width,
          response_mm: Math.round(response * 100) / 100,
          n_clicks: nClicks,
          rt: Math.round(performance.now() - t0)
        });
      }
      document.addEventListener("keydown", onKey);
    }
  };
}
