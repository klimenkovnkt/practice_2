function calibrationScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;background:#fff;user-select:none;overflow:hidden;">
        <p style="text-align:center;font-size:16px;margin-top:30px;padding:0 20px;">
          Приложите линейку к чёрной полосе ниже.<br>
          Кнопками сделайте её длину ровно <b>100 мм</b>.<br>
          Когда готово — нажмите «Готово».
        </p>
        <div id="calib-line" style="position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);height:4px;background:#000;width:100mm;"></div>
        <div style="position:absolute;left:50%;top:75%;transform:translateX(-50%);display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:90%;">
          <button class="jspsych-btn calib-btn" data-delta="-10" style="padding:8px 12px;font-size:14px;">−10 мм</button>
          <button class="jspsych-btn calib-btn" data-delta="-1" style="padding:8px 12px;font-size:14px;">−1 мм</button>
          <button class="jspsych-btn calib-btn" data-delta="1" style="padding:8px 12px;font-size:14px;">+1 мм</button>
          <button class="jspsych-btn calib-btn" data-delta="10" style="padding:8px 12px;font-size:14px;">+10 мм</button>
          <button class="jspsych-btn" id="calib-done" style="padding:8px 20px;font-size:14px;background:#4CAF50;color:#fff;">Готово</button>
        </div>
        <div id="calib-info" style="position:absolute;left:50%;top:85%;transform:translateX(-50%);font-size:14px;color:#666;"></div>
      </div>`,
    choices: "NO_KEYS",
    trial_duration: null,
    on_load: function() {
      const target_mm = 100;
      let current_mm = 100; // Начинаем с 100 мм (CSS)
      const line = document.querySelector("#calib-line");
      const info = document.querySelector("#calib-info");

      function updateDisplay() {
        line.style.width = current_mm + "mm";
        // Измеряем реальный размер в пикселях
        const rect = line.getBoundingClientRect();
        const width_px = rect.width;
        info.textContent = `Текущий размер: ${current_mm} мм (${Math.round(width_px)} px)`;
      }

      updateDisplay();

      document.querySelectorAll(".calib-btn").forEach(btn => {
        btn.addEventListener("click", function(e) {
          e.preventDefault();
          const delta = parseInt(btn.getAttribute("data-delta"), 10);
          current_mm = Math.max(10, current_mm + delta);
          updateDisplay();
        });
      });

      document.querySelector("#calib-done").addEventListener("click", function() {
        // Измеряем финальный размер в пикселях
        const rect = line.getBoundingClientRect();
        const width_px = rect.width;
        SCALE = width_px / target_mm; // пикселей на мм
        jsPsych.finishTrial({ 
          trial_kind: "calibration", 
          px_per_mm: SCALE, 
          width_mm: current_mm,
          width_px: width_px 
        });
      });
    }
  };
}
