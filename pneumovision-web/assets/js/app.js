/* PneumoVision — vanilla interactions for landing page & one-page demo */

(function () {
  "use strict";

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Animated key-figure counters */
  const counterEls = Array.from(document.querySelectorAll("[data-count]"));
  function formatCounter(val, decimals, useComma, suffix) {
    const fixed = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
    const parts = fixed.split(".");
    if (useComma) parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".") + (suffix || "");
  }
  function runCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const useComma = el.dataset.comma === "true";
    const suffix = el.dataset.suffix || "";
    if (prefersReducedMotion || isNaN(target)) {
      el.textContent = formatCounter(target, decimals, useComma, suffix);
      return;
    }
    const duration = 900;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatCounter(target * eased, decimals, useComma, suffix);
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = formatCounter(target, decimals, useComma, suffix);
    }
    requestAnimationFrame(tick);
  }
  if (counterEls.length) {
    if ("IntersectionObserver" in window && !prefersReducedMotion) {
      const counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            runCounter(entry.target);
            counterObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.35 }
      );
      counterEls.forEach((el) => counterObserver.observe(el));
    } else {
      counterEls.forEach(runCounter);
    }
  }

  /* Before/After interactive X-ray slider */
  const compareRange = document.getElementById("compare-range");
  const compareBefore = document.getElementById("compare-before");
  const compareDivider = document.getElementById("compare-divider");
  if (compareRange && compareBefore && compareDivider) {
    const updateSlider = (val) => {
      const pct = Math.min(90, Math.max(10, Number(val)));
      compareBefore.style.clipPath = "inset(0 " + (100 - pct) + "% 0 0)";
      compareDivider.style.left = pct + "%";
    };
    compareRange.addEventListener("input", (e) => updateSlider(e.target.value));
    updateSlider(compareRange.value);
  }

  /* Active nav item while scrolling (demo page) */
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

  /* Metric tooltip click toggle */
  const metricTips = Array.from(document.querySelectorAll(".metric-tip"));
  if (metricTips.length) {
    metricTips.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = btn.classList.contains("is-open");
        metricTips.forEach((item) => item.classList.remove("is-open"));
        if (!wasOpen) btn.classList.add("is-open");
      });
    });
    document.addEventListener("click", () => {
      metricTips.forEach((item) => item.classList.remove("is-open"));
    });
  }

  /* Console: recorded predictions from the revised models (verified via src/infer.py) */
  const modelMeta = {
    yolo: {
      name: "YOLOv8-cls",
      desc: "Recall Pneumonia 99.23%, Recall Normal 76.92%"
    },
    resnet: {
      name: "ResNet50",
      desc: "Recall Pneumonia 99.49%, Recall Normal 67.52%"
    },
    cnn: {
      name: "Custom CNN",
      desc: "Recall Pneumonia 95.13%, Recall Normal 62.82%"
    }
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
    },
    edge_pneumonia: {
      summary: "Model tidak sepakat (2 Pneumonia, 1 Normal)",
      models: {
        yolo: { verdict: "Pneumonia", confidence: "99.98%", pneumonia: "99.98%", normal: "0.02%", traceProb: "Peluang Pneumonia: 99.98%", consensusClass: "red" },
        resnet: { verdict: "Pneumonia", confidence: "100.00%", pneumonia: "100.00%", normal: "0.00%", traceProb: "Peluang Pneumonia: 100.00%", consensusClass: "red" },
        cnn: { verdict: "Normal", confidence: "72.00%", pneumonia: "28.00%", normal: "72.00%", traceProb: "Peluang Normal: 72.00%", consensusClass: "green" }
      }
    },
    edge_normal: {
      summary: "Model tidak sepakat (1 Normal, 2 Pneumonia)",
      models: {
        yolo: { verdict: "Normal", confidence: "93.69%", pneumonia: "6.31%", normal: "93.69%", traceProb: "Peluang Normal: 93.69%", consensusClass: "green" },
        resnet: { verdict: "Pneumonia", confidence: "69.39%", pneumonia: "69.39%", normal: "30.61%", traceProb: "Peluang Pneumonia: 69.39%", consensusClass: "red" },
        cnn: { verdict: "Pneumonia", confidence: "83.82%", pneumonia: "83.82%", normal: "16.18%", traceProb: "Peluang Pneumonia: 83.82%", consensusClass: "red" }
      }
    }
  };

  const consensusList = document.getElementById("consensus-list");
  const consensusBadge = document.getElementById("consensus-badge");
  const summaryBox = document.getElementById("consensus-summary-box");
  const summaryLabel = document.getElementById("consensus-summary-label");
  const summaryVerdict = document.getElementById("consensus-verdict");
  const summaryNote = document.getElementById("consensus-verdict-note");
  const viewerPlate = document.getElementById("viewer-plate");
  const aiStatus = document.getElementById("ai-status");
  const aiStatusText = document.getElementById("ai-status-text");

  let selectedSample = "pneumonia";
  let scanTimer = null;

  function renderConsensus(sampleData) {
    if (!consensusList) return;
    const keys = ["yolo", "resnet", "cnn"];

    if (!sampleData) {
      if (consensusBadge) {
        consensusBadge.className = "consensus-badge consensus-badge--empty";
        consensusBadge.textContent = "Menunggu uji lokal";
      }
      if (summaryBox && summaryLabel && summaryVerdict && summaryNote) {
        summaryBox.className = "consensus-summary is-empty";
        summaryLabel.textContent = "Status analisis";
        summaryVerdict.className = "consensus-summary__verdict muted";
        summaryVerdict.textContent = "Memproses citra";
        summaryNote.textContent = "Foto unggahan sedang diproses secara bersamaan oleh YOLOv8-cls, ResNet50, dan Custom CNN.";
      }
      consensusList.innerHTML = keys.map((key) => {
        const meta = modelMeta[key];
        return (
          '<div class="consensus-row">' +
            '<div class="consensus-row__top">' +
              '<div><div class="consensus-row__name">' + meta.name + '</div><div class="consensus-row__file">' + meta.desc + '</div></div>' +
              '<div class="consensus-row__metrics"><span class="consensus-row__class muted">—</span><span class="consensus-row__pct muted">—</span></div>' +
            '</div>' +
            '<div class="consensus-bar"><div class="consensus-bar__fill consensus-bar__fill--empty" style="transform:scaleX(0)"></div></div>' +
          '</div>'
        );
      }).join("");
      return;
    }

    const verdicts = keys.map((k) => sampleData.models[k].verdict);
    const confs = keys.map((k) => parseFloat(sampleData.models[k].confidence) || 0);
    const pneuCount = verdicts.filter((v) => v === "Pneumonia").length;
    const normCount = verdicts.length - pneuCount;
    const majority = pneuCount >= normCount ? "Pneumonia" : "Normal";
    const allAgree = pneuCount === 3 || normCount === 3;
    const minConf = Math.min(...confs);

    if (consensusBadge) {
      if (allAgree) {
        consensusBadge.className = "consensus-badge consensus-badge--agree";
        consensusBadge.textContent = "3/3 Model Sepakat";
      } else {
        consensusBadge.className = "consensus-badge consensus-badge--disagree";
        consensusBadge.textContent = "⚠ Tidak Sepakat (" + Math.max(pneuCount, normCount) + " vs " + Math.min(pneuCount, normCount) + ")";
      }
    }

    if (summaryBox && summaryLabel && summaryVerdict && summaryNote) {
      summaryBox.className = "consensus-summary " + (allAgree ? (majority === "Pneumonia" ? "is-pneu" : "is-normal") : "is-warn");
      summaryLabel.textContent = allAgree ? "Ketiga model sepakat" : "Kesimpulan mayoritas (2 vs 1)";
      summaryVerdict.className = "consensus-summary__verdict " + (majority === "Pneumonia" ? "red" : "green");
      summaryVerdict.textContent = majority;
      if (allAgree && minConf >= 90) {
        summaryNote.textContent = "Semua model memprediksi " + majority.toLowerCase() + " dengan keyakinan tinggi (>90%).";
      } else if (allAgree) {
        summaryNote.textContent = "Semua model memprediksi " + majority.toLowerCase() + ", namun ada model dengan keyakinan di bawah 90% (" + minConf.toFixed(2) + "%).";
      } else {
        summaryNote.textContent = pneuCount + " model memprediksi Pneumonia dan " + normCount + " model Normal. Gunakan rujukan dokter radiologi untuk kepastian.";
      }
    }

    consensusList.innerHTML = keys.map((key) => {
      const meta = modelMeta[key];
      const res = sampleData.models[key];
      const pct = Math.max(0, Math.min(100, parseFloat(res.confidence) || 0));
      const scale = pct > 0 ? Math.max(pct / 100, 0.02) : 0;
      const isPneu = res.verdict === "Pneumonia";
      const isDiff = !allAgree && res.verdict !== majority;
      const diffBadge = isDiff ? '<span class="consensus-diff">BERBEDA</span>' : "";
      const clsColor = isPneu ? "red" : "green";
      const barCls = isPneu ? "consensus-bar__fill--pneu" : "consensus-bar__fill--norm";
      return (
        '<div class="consensus-row">' +
          '<div class="consensus-row__top">' +
            '<div><div class="consensus-row__name">' + meta.name + diffBadge + '</div><div class="consensus-row__file">' + meta.desc + '</div></div>' +
            '<div class="consensus-row__metrics"><span class="consensus-row__class ' + clsColor + '">' + res.verdict + '</span><span class="consensus-row__pct">' + res.confidence + '</span></div>' +
          '</div>' +
          '<div class="consensus-bar"><div class="consensus-bar__fill ' + barCls + '" style="transform:scaleX(' + scale.toFixed(4) + ')"></div></div>' +
        '</div>'
      );
    }).join("");
  }

  function renderResult() {
    renderConsensus(sampleResults[selectedSample]);
  }

  function runWithScan(callback) {
    if (prefersReducedMotion || !viewerPlate) {
      callback();
      return;
    }
    if (scanTimer) window.clearTimeout(scanTimer);
    viewerPlate.classList.add("is-scanning");
    if (aiStatus) aiStatus.classList.add("is-loading");
    if (aiStatusText) aiStatusText.textContent = "Menganalisis citra...";
    scanTimer = window.setTimeout(() => {
      viewerPlate.classList.remove("is-scanning");
      if (aiStatus) aiStatus.classList.remove("is-loading");
      if (aiStatusText) aiStatusText.textContent = "Model siap";
      callback();
    }, 420);
  }

  const viewerImage = document.getElementById("viewer-image");
  const viewerFile = document.getElementById("viewer-file");
  const sampleButtons = Array.from(document.querySelectorAll(".sample"));

  sampleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      selectedSample = button.dataset.sample || "pneumonia";
      sampleButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active && selectedSample === "pneumonia");
        item.classList.toggle("is-active--normal", active && selectedSample === "normal");
        item.classList.toggle("is-active--warn", active && selectedSample.startsWith("edge_"));
      });
      runWithScan(() => {
        viewerImage.src = button.dataset.image;
        viewerFile.textContent = button.dataset.file;
        viewerImage.alt = selectedSample.includes("normal")
          ? "Citra X-ray dada normal"
          : "Citra X-ray dada pasien pneumonia";
        renderResult();
      });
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
      reader.onload = async () => {
        if (typeof reader.result !== "string") return;
        const dataUrl = reader.result;
        viewerImage.src = dataUrl;
        viewerFile.textContent = file.name;
        viewerImage.alt = "Citra X-ray unggahan pengguna";
        selectedSample = "custom";
        delete sampleResults.custom;
        sampleButtons.forEach((item) => {
          item.classList.remove("is-active", "is-active--normal", "is-active--warn");
        });
        renderResult();

        if (viewerPlate) viewerPlate.classList.add("is-scanning");
        if (aiStatus) aiStatus.classList.add("is-loading");
        if (aiStatusText) aiStatusText.textContent = "Menjalankan 3 model AI…";
        uploadBtn.disabled = true;

        try {
          const resp = await fetch("/api/infer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: dataUrl })
          });
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          const payload = await resp.json();
          if (payload && payload.models) {
            sampleResults.custom = payload;
          }
        } catch (err) {
          delete sampleResults.custom;
        } finally {
          if (viewerPlate) viewerPlate.classList.remove("is-scanning");
          if (aiStatus) aiStatus.classList.remove("is-loading");
          if (aiStatusText) aiStatusText.textContent = "Model siap";
          uploadBtn.disabled = false;
          fileInput.value = "";
          renderResult();
        }
      };
      reader.readAsDataURL(file);
    });
  }

  renderResult();

  /* Reveal sections and charts as they enter the viewport */
  const revealSelectors = [
    ".lp-figure",
    ".lp-compare__copy",
    ".compare-stage",
    ".explainer-card",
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
