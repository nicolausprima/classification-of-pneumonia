/* PneumoVision — vanilla interactions for the one-page demo */

(function () {
  "use strict";

  /* Active nav item while scrolling */
  const links = Array.from(document.querySelectorAll(".demo-nav__links a"));
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (links.length && sections.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((link) => {
            const active = link.getAttribute("href") === "#" + entry.target.id;
            link.classList.toggle("is-active", active);
            if (active) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-96px 0px -68% 0px", threshold: 0 }
    );
    sections.forEach((section) => observer.observe(section));
  }

  /* Console: recorded predictions from the revised models */
  const modelMeta = {
    yolo: { name: "YOLOv8-cls", desc: "Model terpilih", inputSize: "160x160" },
    resnet: { name: "ResNet50", desc: "Model pralatih", inputSize: "150x150" },
    cnn: { name: "Custom CNN", desc: "Model buatan sendiri", inputSize: "150x150" }
  };

  const sampleResults = {
    pneumonia: {
      summary: "Ketiga model sepakat: Pneumonia",
      models: {
        yolo: { verdict: "Pneumonia", confidence: "100.00%", pneumonia: "100.00%", normal: "0.00%", traceProb: "Peluang Pneumonia: 100.00%", consensusClass: "red" },
        resnet: { verdict: "Pneumonia", confidence: "99.89%", pneumonia: "99.89%", normal: "0.11%", traceProb: "Peluang Pneumonia: 99.89%", consensusClass: "green" },
        cnn: { verdict: "Pneumonia", confidence: "93.42%", pneumonia: "93.42%", normal: "6.58%", traceProb: "Peluang Pneumonia: 93.42%", consensusClass: "slate" }
      }
    },
    normal: {
      summary: "Ketiga model sepakat: Normal",
      models: {
        yolo: { verdict: "Normal", confidence: "99.95%", pneumonia: "0.05%", normal: "99.95%", traceProb: "Peluang Normal: 99.95%", consensusClass: "green" },
        resnet: { verdict: "Normal", confidence: "75.91%", pneumonia: "24.09%", normal: "75.91%", traceProb: "Peluang Normal: 75.91%", consensusClass: "green" },
        cnn: { verdict: "Normal", confidence: "55.13%", pneumonia: "44.87%", normal: "55.13%", traceProb: "Peluang Normal: 55.13%", consensusClass: "slate" }
      }
    }
  };

  const tabButtons = Array.from(document.querySelectorAll(".model-tabs__btn"));
  const resultModel = document.getElementById("result-model");
  const resultStamp = document.getElementById("result-stamp");
  const resultConfidence = document.getElementById("result-confidence");
  const probPneu = document.getElementById("prob-pneu");
  const probNormal = document.getElementById("prob-normal");
  const probBar = document.getElementById("prob-bar");
  const probNormalBar = document.getElementById("prob-normal-bar");
  const consensusList = document.getElementById("consensus-list");
  const traceList = document.getElementById("trace-list");
  const viewerCaption = document.getElementById("viewer-caption");

  let selectedModel = "yolo";
  let selectedSample = "pneumonia";

  function renderConsensus(sampleData) {
    if (!consensusList) return;
    const keys = ["yolo", "resnet", "cnn"];
    consensusList.innerHTML = keys.map((key) => {
      const meta = modelMeta[key];
      if (!sampleData) {
        return (
          '<div class="consensus-row">' +
            '<div><div class="consensus-row__name">' + meta.name + '</div><div class="consensus-row__file">' + meta.desc + '</div></div>' +
            '<span class="consensus-row__class muted">—</span>' +
            '<span class="consensus-row__pct muted">—</span>' +
          '</div>'
        );
      }
      const res = sampleData.models[key];
      return (
        '<div class="consensus-row">' +
          '<div><div class="consensus-row__name">' + meta.name + '</div><div class="consensus-row__file">' + meta.desc + '</div></div>' +
          '<span class="consensus-row__class ' + res.consensusClass + '">' + res.verdict + '</span>' +
          '<span class="consensus-row__pct">' + res.confidence + '</span>' +
        '</div>'
      );
    }).join("");
  }

  function renderResult() {
    if (!resultStamp || !traceList) return;
    const meta = modelMeta[selectedModel];
    const sampleData = sampleResults[selectedSample];

    if (viewerCaption) {
      viewerCaption.textContent = "Foto rontgen dada (resolusi " + meta.inputSize + " piksel)";
    }

    renderConsensus(sampleData);

    if (!sampleData) {
      resultModel.textContent = meta.name;
      resultStamp.textContent = "Belum diuji";
      resultStamp.classList.remove("is-normal");
      resultStamp.classList.add("is-empty");
      resultConfidence.textContent = "Foto unggahan belum diproses model";
      probPneu.textContent = "—";
      probNormal.textContent = "—";
      probBar.style.width = "0%";
      probNormalBar.style.width = "0%";
      traceList.innerHTML =
        "<li>Membaca foto rontgen dalam skala abu-abu</li>" +
        "<li>Menyesuaikan ukuran foto ke " + meta.inputSize + " piksel</li>" +
        "<li class=\"trace__final\">Gunakan model " + meta.name + " secara lokal untuk menguji foto ini</li>";
      return;
    }

    const data = sampleData.models[selectedModel];
    resultModel.textContent = meta.name;
    resultStamp.textContent = data.verdict;
    resultStamp.classList.toggle("is-normal", data.verdict === "Normal");
    resultStamp.classList.remove("is-empty");
    resultConfidence.textContent = data.confidence;
    probPneu.textContent = data.pneumonia;
    probNormal.textContent = data.normal;
    probBar.style.width = parseFloat(data.pneumonia) > 0 ? "max(" + data.pneumonia + ", 8px)" : "0%";
    probNormalBar.style.width = parseFloat(data.normal) > 0 ? "max(" + data.normal + ", 8px)" : "0%";
    traceList.innerHTML =
      "<li>Membaca foto rontgen dalam skala abu-abu</li>" +
      "<li>Menyesuaikan ukuran foto ke " + meta.inputSize + " piksel</li>" +
      "<li>Menghitung peluang Pneumonia vs Normal</li>" +
      "<li>" + data.traceProb + "</li>" +
      "<li class=\"trace__final\">" + sampleData.summary + "</li>";
  }

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      selectedModel = button.dataset.model;
      tabButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderResult();
    });
  });

  const viewerImage = document.getElementById("viewer-image");
  const viewerFile = document.getElementById("viewer-file");
  const sampleButtons = Array.from(document.querySelectorAll(".sample"));

  sampleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      viewerImage.src = button.dataset.image;
      viewerFile.textContent = button.dataset.file;
      selectedSample = button.dataset.sample || (button.dataset.file.includes("Pneumonia") ? "pneumonia" : "normal");
      viewerImage.alt = selectedSample === "pneumonia"
        ? "Citra X-ray dada pasien pneumonia"
        : "Citra X-ray dada normal";
      sampleButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active && selectedSample === "pneumonia");
        item.classList.toggle("is-active--normal", active && selectedSample === "normal");
      });
      renderResult();
    });
  });

  const uploadBtn = document.getElementById("viewer-upload");
  const fileInput = document.getElementById("viewer-file-input");
  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        viewerImage.src = reader.result;
        viewerFile.textContent = file.name;
        viewerImage.alt = "Citra X-ray unggahan pengguna";
        selectedSample = "custom";
        sampleButtons.forEach((item) => {
          item.classList.remove("is-active", "is-active--normal");
        });
        renderResult();
      };
      reader.readAsDataURL(file);
    });
  }

  renderResult();

  /* Reveal sections and charts as they enter the viewport */
  const revealSelectors = [
    ".lp-figure",
    ".lp-benchmark__inner > div",
    ".metric-table",
    ".lp-clinical__inner > div",
    ".clinical-card",
    ".pipeline-step",
    ".lp-closing__inner > div",
    ".lp-footer__inner > div",
    ".demo-section__head",
    ".demo-section__body > .card",
    ".demo-section__body > .grid-2",
    ".demo-footer > span",
    ".curves"
  ];

  const revealTargets = [];
  revealSelectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((element) => {
      if (!revealTargets.includes(element)) revealTargets.push(element);
    });
  });

  revealTargets.forEach((element, index) => {
    element.style.setProperty("--pv-delay", (index % 5) * 70 + "ms");
  });

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    revealTargets.forEach((element) => revealObserver.observe(element));
  } else {
    revealTargets.forEach((element) => element.classList.add("is-visible"));
  }
})();
