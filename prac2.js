/* ============================================================
   ЭКСПЕРИМЕНТ: воспринимаемая ширина мишени в окружении
   индукторов разного размера и категории (jsPsych 7)
   ============================================================ */

/* ---------- КОНФИГУРАЦИЯ ---------- */
const CONFIG = {
  experiment_id: "h37fQ4xxQEFD",
  stimuliDir: "images/",                 // 64 конфигурации
  trainSrc: "images/dogs_target.png",    // одиночная мишень для тренировки
  trainTrials: 6,                        // 6 проб на одной картинке
  trainWidthMM: 22,                      // физическая ширина тренировки, мм

  // Геометрия в мм, начало координат — центр экрана, y вверх
  IMG_W: 130, IMG_H: 140,
  IMG_Y: 5,                              // центр картинки на 5 мм выше центра экрана
  LINE_Y: -70, LINE_X0: -95, LINE_X1: -10, LINE_TH: 3,
  STOP_X0: -95, STOP_X1: -94.5, STOP_H: 10, STOP_TH: 0.5,
  MARK_H: 10, MARK_TH: 0.5,
  ZONE_X0: -94.5, ZONE_X1: -10, ZONE_Y0: -77, ZONE_Y1: -63,
  CALIB_MM: 100,                         // длина калибровочной линии, мм
  NATIVE_PX_PER_MM: 5                    // 650 px / 130 мм
};

const jsPsych = initJsPsych({
  extensions: [
    {
      type: jsPsychExtensionPipe,
      params: {
        experiment_id: CONFIG.experiment_id,
        filename: () => `${subject_id}.csv`
      }
    }
  ],
  show_progress_bar: true,
  message_progress_bar: "Прогресс"
});

const subject_id = jsPsych.randomization.randomID(10);
jsPsych.data.addProperties({ subject_id: subject_id });

/* ---------- ПЛАГИН: картинка + измерительная линия ---------- */
const imageLineResponse = {
  name: "image-line-response",
  trial: function (display_element, options) {
    const C = CONFIG;
    const k = options.scale;                 // px на мм (из калибровки)
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const X = (x) => cx + x * k;
    const Y = (y) => cy - y * k;

    display_element.innerHTML = `
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;
                  overflow:hidden;user-select:none;background:#fff;">
        <img id="ilr-stim" src="${options.src}" style="position:absolute;visibility:hidden;">
        <svg id="ilr-svg" style="position:absolute;left:0;top:0;width:100%;height:100%;cursor:crosshair;"></svg>
      </div>`;

    const svg = display_element.querySelector("#ilr-svg");
    const img = display_element.querySelector("#ilr-stim");

    function rect(x_mm, w_mm, y_top_mm, h_mm) {   // y_top_mm — ВЕРХНИЙ край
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

    img.onload = function () {
      let w, h;
      if (options.width_mm) {
        // тренировка: физическая ширина задана явно
        w = options.width_mm * k;
        h = w * (img.naturalHeight / img.naturalWidth);
      } else {
        // основной блок: нативный PNG 5 px/mm
        const scale = k / CONFIG.NATIVE_PX_PER_MM;
        w = img.naturalWidth * scale;
        h = img.naturalHeight * scale;
      }
      img.style.width = w + "px";
      img.style.height = h + "px";
      img.style.left = (cx - w / 2) + "px";
      img.style.top = (cy - CONFIG.IMG_Y * k - h / 2) + "px";
      img.style.visibility = "visible";

      // измерительная линия: 85 мм, толщина 3 мм, центр y = -70
      rect(CONFIG.LINE_X0, CONFIG.LINE_X1 - CONFIG.LINE_X0,
           CONFIG.LINE_Y + CONFIG.LINE_TH / 2, CONFIG.LINE_TH);
      // левый ограничитель: 10 мм высотой, 0.5 мм толщиной
      rect(CONFIG.STOP_X0, CONFIG.STOP_X1 - CONFIG.STOP_X0,
           CONFIG.LINE_Y + CONFIG.STOP_H / 2, CONFIG.STOP_H);
    };

    svg.addEventListener("mousedown", function (e) {
      const x_mm = (e.clientX - cx) / k;
      const y_mm = (cy - e.clientY) / k;
      if (x_mm < CONFIG.ZONE_X0 || x_mm > CONFIG.ZONE_X1) return;   // вне зоны — ничего
      if (y_mm < CONFIG.ZONE_Y0 || y_mm > CONFIG.ZONE_Y1) return;
      response = x_mm - CONFIG.LINE_X0;   // = xm + 95, диапазон 0.5–85 мм
      nClicks++;
      if (markRect) markRect.remove();     // повторный клик заменяет отметку
      // ПРАВЫЙ край отметки = координата клика
      markRect = rect(x_mm - CONFIG.MARK_TH, CONFIG.MARK_TH,
                      CONFIG.LINE_Y + CONFIG.MARK_H / 2, CONFIG.MARK_H);
    });

    function onKey(e) {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (response === null) return;       // до первого валидного клика пробел заблокирован
      document.removeEventListener("keydown", onKey);
      jsPsych.finishTrial({
        trial_type: "image-line-response",
        block: options.block,
        stimulus: options.src,
        filename: options.filename || null,
        target: options.target || null,
        context: options.context || null,
        set: options.set || null,
        inducer_size: options.inducer_size || null,
        train_width: options.train_width === undefined ? null : options.train_width,
        response_mm: Math.round(response * 100) / 100,
        n_clicks: nClicks,
        rt: Math.round(performance.now() - t0)
      });
    }
    document.addEventListener("keydown", onKey);
  }
};

/* ---------- ПЛАГИН: калибровка линейкой ---------- */
const calibrationPlugin = {
  name: "calibration",
  trial: function (display_element, options) {
    const target_mm = CONFIG.CALIB_MM;
    let width_px = Math.round(window.innerWidth * 0.35);
    display_element.innerHTML = `
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;
                  background:#fff;user-select:none;">
        <p style="text-align:center;font-size:18px;margin-top:20px;">
          Приложите линейку к чёрной полосе ниже.<br>
          Стрелки ←/→ меняют длину на 1 мм, ↑/↓ — на 10 мм.<br>
          Сделайте полосу ровно <b>${target_mm} мм</b> и нажмите <b>Пробел</b>.
        </p>
        <div id="calib-line" style="position:absolute;left:50%;top:50%;
             transform:translate(-50%,-50%);height:4px;background:#000;"></div>
      </div>`;
    const line = display_element.querySelector("#calib-line");
    line.style.width = width_px + "px";

    function onKey(e) {
      if (e.code === "ArrowLeft")  width_px = Math.max(50, width_px - 1);
      else if (e.code === "ArrowRight") width_px += 1;
      else if (e.code === "ArrowDown")  width_px = Math.max(50, width_px - 10);
      else if (e.code === "ArrowUp")    width_px += 10;
      else if (e.code === "Space") {
        e.preventDefault();
        document.removeEventListener("keydown", onKey);
        const k = width_px / target_mm;   // px на мм
        jsPsych.finishTrial({ trial_type: "calibration", px_per_mm: k });
        return;
      } else return;
      e.preventDefault();
      line.style.width = width_px + "px";
    }
    document.addEventListener("keydown", onKey);
  }
};

/* ---------- ПЛАГИН: группа + имя/фамилия ---------- */
const demographicsPlugin = {
  name: "demographics",
  trial: function (display_element, options) {
    display_element.innerHTML = `
      <div style="max-width:560px;margin:60px auto;text-align:left;">
        <h2>Информация об участнике</h2>
        <p>Номер группы:</p>
        <input id="demo-group" type="text" style="font-size:16px;padding:6px;width:160px;">
        <p>Имя и фамилия:</p>
        <input id="demo-name" type="text" style="font-size:16px;padding:6px;width:300px;">
        <p><button id="demo-next" class="jspsych-btn">Продолжить</button></p>
      </div>`;
    display_element.querySelector("#demo-next").addEventListener("click", () => {
      const group = display_element.querySelector("#demo-group").value.trim();
      const name  = display_element.querySelector("#demo-name").value.trim();
      if (!group || !name) { alert("Пожалуйста, заполните оба поля."); return; }
      jsPsych.data.addProperties({ group: group, name: name });
      jsPsych.finishTrial({ trial_type: "demographics", group: group, name: name });
    });
  }
};

/* ---------- ВСПОМОГАТЕЛЬНОЕ ---------- */
function instr(stimulus) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: stimulus,
    choices: ["Space"],
    trial_duration: null,
    prompt: "<p><i>Нажмите Пробел, чтобы продолжить.</i></p>"
  };
}

const CATS = ["dogs", "cats", "shoes", "bags"];
const CONTEXTS = ["identical", "same", "near", "different"];
const SETS = ["A", "B"];
const SIZES = [10, 40];

/* 64 конфигурации: имя вида dogs_identical_A_40.png */
function buildMainList() {
  const list = [];
  for (const t of CATS) for (const c of CONTEXTS) for (const s of SETS) for (const z of SIZES) {
    const filename = `${t}_${c}_${s}_${z}.png`;
    list.push({
      src: CONFIG.stimuliDir + filename,
      filename: filename, target: t, context: c, set: s, inducer_size: z
    });
  }
  return jsPsych.randomization.shuffle(list);
}

/* ---------- TIMELINE ---------- */
const timeline = [];

timeline.push(instr(`
  <h2>Исследование восприятия</h2>
  <p>Вам будет предложено оценивать ширину изображений на экране.</p>
  <p>Участие добровольное, эксперимент займёт около 10–15 минут.</p>
  <p>Перед началом вам понадобится обычная линейка (для настройки масштаба экрана).</p>
`));

timeline.push({ type: demographicsPlugin });

timeline.push(instr(`
  <h2>Настройка масштаба</h2>
  <p>Сейчас появится чёрная полоса. Измерьте её линейкой и с помощью стрелок
  на клавиатуре сделайте так, чтобы её длина была ровно <b>100 мм</b>.</p>
  <p>Линейка нужна только для этого шага — в самом эксперименте прикладывать
  линейку к картинкам нельзя.</p>
`));

let SCALE = null; // px на мм
timeline.push({
  type: calibrationPlugin,
  on_finish: (data) => { SCALE = data.px_per_mm; }
});

/* --- Тренировка: 6 проб на одиночной мишени --- */
timeline.push(instr(`
  <h2>Тренировка</h2>
  <p>Сейчас вы потренируетесь оценивать ширину изображения.</p>
  <p>В центре экрана появится картинка. Ваша задача — оценить её
  <b>максимальную горизонтальную ширину</b>: расстояние от крайней левой
  до крайней правой точки, включая выступающие части.</p>
  <p>Ниже изображения находится линия с вертикальной отметкой слева.
  Щёлкните мышью по линии так, чтобы расстояние от внешнего левого края
  начальной отметки до <b>внешнего правого края</b> вашей отметки совпало
  с видимой шириной изображения.</p>
  <p>Можно изменить ответ повторным щелчком. Когда будете готовы — нажмите
  <b>Пробел</b>. Оценивайте на глаз, не прикладывайте линейку или пальцы.</p>
  <p>Потренируйтесь на этой картинке несколько раз, а затем начнётся основная
  часть, где вокруг центрального изображения появятся другие.</p>
`));

for (let i = 0; i < CONFIG.trainTrials; i++) {
  timeline.push({
    type: imageLineResponse,
    block: "training",
    scale: () => SCALE,
    src: CONFIG.trainSrc,
    filename: "dogs_target.png",
    target: "dogs",
    train_width: null,
    width_mm: CONFIG.trainWidthMM
  });
}

/* --- Основная часть: 64 конфигурации --- */
timeline.push(instr(`
  <h2>Основная часть</h2>
  <p>В центре экрана Вам будет показано изображение. В основном блоке
  эксперимента вокруг него могут появляться другие изображения.
  Оценивайте <b>только ширину центрального изображения</b> — расстояние
  от его крайней левой до крайней правой точки, включая выступающие части.
  Для пары обуви оценивайте ширину всей пары.</p>
  <p>Ниже находится линия с отметкой слева. Щёлкните по ней так, чтобы
  расстояние от внешнего левого края начальной отметки до внешнего правого
  края вашей отметки совпадало с видимой шириной центрального изображения.
  Вы можете изменить ответ повторным щелчком. Когда будете готовы,
  нажмите Пробел.</p>
  <p>Оценивайте на глаз, не прикладывайте к рисункам линейку, пальцы или
  другие предметы.</p>
`));

for (const tr of buildMainList()) {
  timeline.push({
    type: imageLineResponse,
    block: "main",
    scale: () => SCALE,
    src: tr.src, filename: tr.filename,
    target: tr.target, context: tr.context,
    set: tr.set, inducer_size: tr.inducer_size
  });
}

/* --- Финал: спасибо + скачивание CSV --- */
/* --- Финал: спасибо + скачивание CSV --- */
timeline.push({
  type: jsPsychHtmlButtonResponse,
  stimulus: `
    <h2>Спасибо за прохождение!</h2>
    <p>Данные сохранены на сервере. Если по какой-то причине данные не
    сохранились, нажмите кнопку ниже, чтобы скачать копию результатов.</p>`,
  choices: ["Скачать данные (CSV)"],
  button_html: '<button class="jspsych-btn">%choice%</button>',
  on_finish: () => downloadCSV()
});

jsPsych.run(timeline);

/* ---------- CSV-экспорт ---------- */
function downloadCSV() {
  const cols = ["subject_id","group","name","block","filename","target",
                "context","set","inducer_size","train_width","response_mm",
                "n_clicks","rt"];
  const rows = [cols.join(",")];
  jsPsych.data.get().filter({ trial_type: "image-line-response" }).trials.forEach(t => {
    rows.push(cols.map(c => {
      const v = t[c];
      return (typeof v === "string" && v.includes(",")) ? `"${v}"` : (v ?? "");
    }).join(","));
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${subject_id}.csv`;
  a.click();
}
