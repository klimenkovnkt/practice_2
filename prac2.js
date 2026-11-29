const CONFIG = {
  experiment_id: "h37fQ4xxQEFD",
  stimuliDir: "images/",
  trainSrc: "images/dogs_target.png",
  trainTrials: 3,
  trainWidthMM: 22,
  IMG_Y: 5,
  LINE_Y: -70, LINE_X0: -95, LINE_X1: -10, LINE_TH: 3,
  STOP_X0: -95, STOP_X1: -94.5, STOP_H: 10,
  MARK_H: 10, MARK_TH: 0.5,
  ZONE_X0: -94.5, ZONE_X1: -10, ZONE_Y0: -77, ZONE_Y1: -63,
  CALIB_MM: 100,
  NATIVE_PX_PER_MM: 5
};

const jsPsych = initJsPsych({
  extensions: [{
    type: jsPsychExtensionPipe,
    params: {
      experiment_id: CONFIG.experiment_id,
      filename: () => `${subject_id}.csv`
    }
  }]
});

const subject_id = jsPsych.randomization.randomID(10);
jsPsych.data.addProperties({ subject_id });

let SCALE = null;
let participantGroup = '';
let participantName = '';

function createTrial(params) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function() {
      const trainingLabel = params.showTraining ? 
        '<div style="position:absolute;top:20px;left:50%;transform:translateX(-50%);font-size:24px;font-weight:bold;color:#666;">ТРЕНИРОВКА</div>' : '';
      return `
        ${trainingLabel}
        <div style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;user-select:none;background:#fff;">
          <img id="stim-img" src="${params.src}" style="position:absolute;visibility:hidden;">
          <svg id="line-svg" style="position:absolute;left:0;top:0;width:100%;height:100%;cursor:crosshair;"></svg>
        </div>`;
    },
    choices: [" "],
    trial_duration: null,
    on_load: function() {
      // Визуальный крестик в центре на 500 мс
      const crosshair = document.createElement("div");
      crosshair.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:30px;height:30px;pointer-events:none;z-index:1000;";
      crosshair.innerHTML = '<svg width="30" height="30"><line x1="0" y1="15" x2="30" y2="15" stroke="red" stroke-width="2"/><line x1="15" y1="0" x2="15" y2="30" stroke="red" stroke-width="2"/></svg>';
      document.body.appendChild(crosshair);
      setTimeout(() => crosshair.remove(), 500);

      const k = SCALE;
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

      window._trialData = { response, nClicks, t0, params };
    },
    on_finish: function() {
      const data = window._trialData;
      if (!data || data.response === null) {
        return { response: null, rt: null };
      }
      return {
        trial_type: "image-line-response",
        block: data.params.block,
        stimulus: data.params.src,
        filename: data.params.filename || null,
        target: data.params.target || null,
        context: data.params.context || null,
        set: data.params.set || null,
        inducer_size: data.params.inducer_size || null,
        train_width: data.params.train_width === undefined ? null : data.params.train_width,
        response_mm: Math.round(data.response * 100) / 100,
        n_clicks: data.nClicks,
        rt: Math.round(performance.now() - data.t0)
      };
    }
  };
}

const CATS = ["dogs", "cats", "shoes", "bags"];
const CONTEXTS = ["identical", "same", "near", "different"];
const SETS = ["A", "B"];
const SIZES = [10, 40];

function buildMainList() {
  const list = [];
  for (const t of CATS) for (const c of CONTEXTS) for (const s of SETS) for (const z of SIZES) {
    const filename = `${t}_${c}_${s}_${z}.png`;
    list.push({ src: CONFIG.stimuliDir + filename, filename, target: t, context: c, set: s, inducer_size: z });
  }
  return jsPsych.randomization.shuffle(list);
}

const timeline = [];

// Вступление
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `<h2>Исследование восприятия</h2><p>Вам будет предложено оценивать ширину изображений на экране.</p><p>Эксперимент займёт около 10–15 минут.</p><p>Перед началом вам понадобится обычная линейка (для настройки масштаба экрана).</p>`,
  choices: [" "],
  trial_duration: null,
  prompt: "<p><i>Нажмите Пробел, чтобы продолжить.</i></p>"
});

// Демография
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div style="max-width:560px;margin:60px auto;text-align:left;">
      <h2>Информация об участнике</h2>
      <p>Номер группы:</p>
      <input id="demo-group" type="text" style="font-size:16px;padding:6px;width:160px;">
      <p>Имя и фамилия:</p>
      <input id="demo-name" type="text" style="font-size:16px;padding:6px;width:300px;">
      <p><button id="demo-next" class="jspsych-btn">Продолжить</button></p>
    </div>`,
  choices: "NO_KEYS",
  trial_duration: null,
  on_load: function() {
    document.querySelector("#demo-next").addEventListener("click", function() {
      const group = document.querySelector("#demo-group").value.trim();
      const name = document.querySelector("#demo-name").value.trim();
      if (!group || !name) {
        alert("Пожалуйста, заполните оба поля.");
        return;
      }
      participantGroup = group;
      participantName = name;
      jsPsych.data.addProperties({ group: group, name: name });
      jsPsych.finishTrial({ trial_type: "demographics", group: group, name: name });
    });
  },
  on_finish: function(data) {
    return { group: data.group, name: data.name };
  }
});

// Инструкция калибровки
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `<h2>Настройка масштаба</h2><p>Сейчас появится чёрная полоса. Приложите к ней линейку и с помощью стрелок на клавиатуре сделайте так, чтобы её длина была ровно <b>100 мм</b>.</p><p><b>Нажмите Пробел, чтобы начать калибровку.</b></p>`,
  choices: [" "],
  trial_duration: null,
  prompt: "<p><i>Нажмите Пробел, чтобы продолжить.</i></p>"
});

// Калибровка
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div style="position:absolute;left:0;top:0;width:100%;height:100%;background:#fff;user-select:none;">
      <p style="text-align:center;font-size:18px;margin-top:20px;">
        Приложите линейку к чёрной полосе ниже.<br>
        Стрелки ←/→ меняют длину на 1 мм, ↑/↓ — на 10 мм.<br>
        Сделайте полосу ровно <b>100 мм</b> и нажмите <b>Пробел</b>.
      </p>
      <div id="calib-line" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:4px;background:#000;"></div>
    </div>`,
  choices: [" "],
  trial_duration: null,
  on_load: function() {
    let width_px = Math.round(window.innerWidth * 0.35);
    const line = document.querySelector("#calib-line");
    line.style.width = width_px + "px";

    function onKey(e) {
      if (e.code === "ArrowLeft") width_px = Math.max(50, width_px - 1);
      else if (e.code === "ArrowRight") width_px += 1;
      else if (e.code === "ArrowDown") width_px = Math.max(50, width_px - 10);
      else if (e.code === "ArrowUp") width_px += 10;
      else if (e.code === "Space") {
        e.preventDefault();
        document.removeEventListener("keydown", onKey);
        SCALE = width_px / CONFIG.CALIB_MM;
        jsPsych.finishTrial({ trial_type: "calibration", px_per_mm: SCALE });
        return;
      } else return;
      e.preventDefault();
      line.style.width = width_px + "px";
    }
    document.addEventListener("keydown", onKey);
  },
  on_finish: function(data) {
    return { px_per_mm: SCALE };
  }
});

// Инструкция тренировки
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `<h2>Тренировка</h2><p>Сейчас вы потренируетесь оценивать ширину изображения.</p><p>В центре экрана появится картинка. Ваша задача — оценить её <b>максимальную горизонтальную ширину</b>: расстояние от крайней левой до крайней правой точки, включая выступающие части.</p><p>Ниже изображения находится линия с вертикальной отметкой слева. Щёлкните мышью по линии так, чтобы расстояние от внешнего левого края начальной отметки до <b>внешнего правого края</b> вашей отметки совпало с видимой шириной изображения.</p><p>Можно изменить ответ повторным щелчком. Когда будете готовы — нажмите <b>Пробел</b>. Оценивайте на глаз, не прикладывайте линейку или пальцы.</p><p>Потренируйтесь на этой картинке несколько раз, а затем начнётся основная часть.</p>`,
  choices: [" "],
  trial_duration: null,
  prompt: "<p><i>Нажмите Пробел, чтобы продолжить.</i></p>"
});

// Тренировочные пробы
for (let i = 0; i < CONFIG.trainTrials; i++) {
  timeline.push(createTrial({
    block: "training",
    src: CONFIG.trainSrc,
    filename: "dogs_target.png",
    target: "dogs",
    train_width: null,
    width_mm: CONFIG.trainWidthMM,
    showTraining: true
  }));
}

// Инструкция основной части
timeline.push({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `<h2>Основная часть</h2><p>В центре экрана Вам будет показано изображение. В основном блоке эксперимента вокруг него могут появляться другие изображения. Оценивайте <b>только ширину центрального изображения</b> — расстояние от его крайней левой до крайней правой точки, включая выступающие части. Для пары обуви оценивайте ширину всей пары.</p><p>Ниже находится линия с отметкой слева. Щёлкните по ней так, чтобы расстояние от внешнего левого края начальной отметки до внешнего правого края вашей отметки совпадало с видимой шириной центрального изображения. Вы можете изменить ответ повторным щелчком. Когда будете готовы, нажмите Пробел.</p><p>Оценивайте на глаз, не прикладывайте к рисункам линейку, пальцы или другие предметы.</p>`,
  choices: [" "],
  trial_duration: null,
  prompt: "<p><i>Нажмите Пробел, чтобы продолжить.</i></p>"
});

// Основные пробы
for (const tr of buildMainList()) {
  timeline.push(createTrial({
    block: "main",
    src: tr.src,
    filename: tr.filename,
    target: tr.target,
    context: tr.context,
    set: tr.set,
    inducer_size: tr.inducer_size,
    showTraining: false
  }));
}

// Финал
timeline.push({
  type: jsPsychHtmlButtonResponse,
  stimulus: `<h2>Спасибо за прохождение!</h2><p>Данные сохранены на сервере. Если по какой-то причине данные не сохранились, нажмите кнопку ниже, чтобы скачать копию результатов.</p>`,
  choices: ["Скачать данные (CSV)"],
  button_html: '<button class="jspsych-btn">%choice%</button>',
  on_finish: function() {
    downloadCSV();
  }
});

jsPsych.run(timeline);

function downloadCSV() {
  const cols = ["subject_id","group","name","block","filename","target","context","set","inducer_size","train_width","response_mm","n_clicks","rt"];
  const rows = [cols.join(",")];
  
  const trialData = jsPsych.data.get().filter({ trial_type: "image-line-response" }).trials;
  
  trialData.forEach(t => {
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
