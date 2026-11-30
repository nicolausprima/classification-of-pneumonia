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

  /* Console: recorded predictions from the leak-free patient-split models (verified via src/web_server.py) */
  const modelMeta = {
    yolo: {
      name: "YOLOv8-cls",
      desc: "Recall Pneumonia 95.99%, Recall Normal 97.69%"
    },
    resnet: {
      name: "ResNet50",
      desc: "Recall Pneumonia 97.89%, Recall Normal 94.80%"
    },
    cnn: {
      name: "Custom CNN",
      desc: "Recall Pneumonia 87.76%, Recall Normal 95.95%"
    }
  };

  const sampleResults = {
    pneumonia: {
      summary: "Ketiga model sepakat: Pneumonia",
      models: {
        yolo: { verdict: "Pneumonia", confidence: "98.85%", pneumonia: "98.85%", normal: "1.15%", traceProb: "Peluang Pneumonia: 98.85%", consensusClass: "red" },
        resnet: { verdict: "Pneumonia", confidence: "100.00%", pneumonia: "100.00%", normal: "0.00%", traceProb: "Peluang Pneumonia: 100.00%", consensusClass: "red" },
        cnn: { verdict: "Pneumonia", confidence: "67.98%", pneumonia: "67.98%", normal: "32.02%", traceProb: "Peluang Pneumonia: 67.98%", consensusClass: "slate" }
      }
    },
    normal: {
      summary: "Ketiga model sepakat: Normal",
      models: {
        yolo: { verdict: "Normal", confidence: "99.80%", pneumonia: "0.20%", normal: "99.80%", traceProb: "Peluang Normal: 99.80%", consensusClass: "green" },
        resnet: { verdict: "Normal", confidence: "100.00%", pneumonia: "0.00%", normal: "100.00%", traceProb: "Peluang Normal: 100.00%", consensusClass: "green" },
        cnn: { verdict: "Normal", confidence: "94.65%", pneumonia: "5.35%", normal: "94.65%", traceProb: "Peluang Normal: 94.65%", consensusClass: "green" }
      }
    },
    edge_pneumonia: {
      summary: "Model tidak sepakat (2 Pneumonia, 1 Normal)",
      models: {
        yolo: { verdict: "Pneumonia", confidence: "100.00%", pneumonia: "100.00%", normal: "0.00%", traceProb: "Peluang Pneumonia: 100.00%", consensusClass: "red" },
        resnet: { verdict: "Pneumonia", confidence: "99.93%", pneumonia: "99.93%", normal: "0.07%", traceProb: "Peluang Pneumonia: 99.93%", consensusClass: "red" },
        cnn: { verdict: "Normal", confidence: "83.02%", pneumonia: "16.98%", normal: "83.02%", traceProb: "Peluang Normal: 83.02%", consensusClass: "green" }
      }
    },
    edge_normal: {
      summary: "Ketiga model sepakat: Normal",
      models: {
        yolo: { verdict: "Normal", confidence: "91.18%", pneumonia: "8.82%", normal: "91.18%", traceProb: "Peluang Normal: 91.18%", consensusClass: "green" },
        resnet: { verdict: "Normal", confidence: "98.85%", pneumonia: "1.15%", normal: "98.85%", traceProb: "Peluang Normal: 98.85%", consensusClass: "green" },
        cnn: { verdict: "Normal", confidence: "86.46%", pneumonia: "13.54%", normal: "86.46%", traceProb: "Peluang Normal: 86.46%", consensusClass: "green" }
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

  /* Interactive training & accuracy charts (Section 03) */
  (function initTrainingCharts() {
    const svgNS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs = {}, text = "") => {
      const node = document.createElementNS(svgNS, tag);
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
      if (text !== "") node.textContent = text;
      return node;
    };

    const epochs12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const xAt = (epochIndex, total = 12) => 44 + (epochIndex * (584 - 44)) / (total - 1);

    const lossData = {
      yolo: {
        color: "var(--red)",
        maxY: 3.60,
        ticks: [3.60, 1.80, 0.00],
        minorTicks: [2.70, 0.90],
        bestIndex: 7,
        bestLabel: "ep 8: 0.0826",
        pillY: 20,
        train: [0.3658, 0.2013, 0.1736, 0.1616, 0.1479, 0.1406, 0.1171, 0.1240, 0.1136, 0.0953],
        val:   [0.1362, 0.1095, 0.0966, 0.4824, 0.1783, 0.1697, 0.1543, 0.0826, 0.1161, 0.1192]
      },
      resnet: {
        color: "var(--green-fill)",
        maxY: 3.60,
        ticks: [3.60, 1.80, 0.00],
        minorTicks: [2.70, 0.90],
        bestIndex: 10,
        bestLabel: "ep 11: 0.0878",
        pillY: 20,
        train: [0.4178, 0.1950, 0.1566, 0.1612, 0.1189, 0.1178, 0.1045, 0.0891, 0.0699, 0.0548, 0.0527, 0.0492],
        val:   [0.3069, 0.2086, 0.1441, 0.1195, 0.1001, 0.1712, 0.1313, 0.1489, 0.1032, 0.1047, 0.0878, 0.1224]
      },
      cnn: {
        color: "var(--slate)",
        maxY: 3.60,
        ticks: [3.60, 1.80, 0.00],
        minorTicks: [2.70, 0.90],
        bestIndex: 7,
        bestLabel: "ep 8: 0.3186",
        pillY: 20,
        train: [0.5182, 0.4233, 0.3723, 0.3577, 0.3296, 0.3183, 0.2977, 0.2594, 0.2507, 0.2555, 0.2464, 0.2298],
        val:   [3.2585, 0.7068, 0.6030, 0.4255, 0.7093, 0.9843, 0.4882, 0.3186, 0.4485, 0.3930, 0.8855, 0.3509]
      }
    };

    const accData = {
      yolo: {
        name: "YOLOv8-cls",
        color: "var(--red)",
        bestIndex: 7,
        bestLabel: "ep 8: 96.44%",
        pillY: 44,
        val: [94.12, 95.21, 96.03, 82.63, 93.02, 93.16, 93.84, 96.44, 95.90, 95.62]
      },
      resnet: {
        name: "ResNet50",
        color: "var(--green-fill)",
        bestIndex: 4,
        bestLabel: "ep 5: 97.67%",
        pillY: 44,
        train: [90.24, 95.24, 95.80, 95.58, 96.92, 96.99, 97.39, 97.79, 98.01, 98.41, 98.41, 98.62],
        val:   [87.14, 92.89, 95.76, 96.58, 97.67, 94.80, 95.49, 94.94, 96.85, 96.99, 97.40, 96.17]
      },
      cnn: {
        name: "Custom CNN",
        color: "var(--slate)",
        bestIndex: 6,
        bestLabel: "ep 7: 91.93%",
        pillY: 50,
        train: [84.55, 88.37, 90.08, 90.06, 91.07, 91.45, 91.96, 92.83, 93.68, 92.68, 93.93, 93.88],
        val:   [72.91, 86.87, 73.46, 91.79, 85.09, 55.13, 91.93, 88.92, 82.63, 84.40, 63.20, 86.18]
      }
    };

    const positionTooltip = (stage, tooltip, xSvg) => {
      const pct = xSvg / 600;
      tooltip.hidden = false;
      if (pct > 0.56) {
        tooltip.style.left = "auto";
        tooltip.style.right = `${Math.max(8, (1 - pct) * stage.clientWidth + 12)}px`;
      } else {
        tooltip.style.right = "auto";
        tooltip.style.left = `${Math.max(8, pct * stage.clientWidth + 12)}px`;
      }
    };

    const renderMetricPanels = ({
      data,
      stagePrefix,
      svgAttr,
      maxY,
      ticks,
      minorTicks,
      formatTick,
      formatVal,
      bestTag,
      pillBelow = false
    }) => {
      Object.entries(data).forEach(([key, cfg]) => {
        const svg = document.querySelector(`[${svgAttr}="${key}"]`);
        const stage = document.querySelector(`[data-chart-stage="${stagePrefix}-${key}"]`);
        if (!svg || !stage) return;
        const tooltip = stage.querySelector(".chart-tooltip");
        const topY = 14;
        const botY = 82;
        const yAt = (v) => botY - (v / maxY) * (botY - topY);

        svg.innerHTML = "";
        minorTicks.forEach((t) => {
          svg.appendChild(el("line", { class: "grid-line--minor", x1: 44, y1: yAt(t).toFixed(1), x2: 584, y2: yAt(t).toFixed(1) }));
        });
        ticks.forEach((t, idx) => {
          const y = yAt(t).toFixed(1);
          const tx = maxY === 100 ? (t === 100 ? 6 : (t === 0 ? 18 : 12)) : 4;
          svg.appendChild(el("line", { class: idx === ticks.length - 1 ? "axis-line" : "grid-line", x1: 44, y1: y, x2: 584, y2: y }));
          svg.appendChild(el("text", { x: tx, y: (Number(y) + 4).toFixed(1) }, formatTick(t)));
        });

        const valPoints = cfg.val.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
        if (cfg.train) {
          const trainPoints = cfg.train.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
          const gapPolygon = [...valPoints, ...trainPoints.slice().reverse()].join(" ");
          svg.appendChild(el("polygon", { class: "curve-area", points: gapPolygon, style: `fill:${cfg.color}` }));
          svg.appendChild(el("polyline", { class: "curve--dashed", points: trainPoints.join(" "), style: `stroke:${cfg.color}` }));
        }
        svg.appendChild(el("polyline", { points: valPoints.join(" "), style: `stroke:${cfg.color}` }));

        const bestX = xAt(cfg.bestIndex);
        const bestY = yAt(cfg.val[cfg.bestIndex]);
        const pillW = 94;
        const pillX = Math.min(584 - pillW, Math.max(44, bestX - pillW / 2));
        const pillY = pillBelow ? (cfg.pillY ?? 44) : (key !== "cnn" ? 20 : (cfg.pillY ?? Math.max(2, bestY - 25)));
        const guideStart = pillBelow ? bestY : pillY + 19;
        const guideEnd = pillBelow ? pillY : bestY;
        svg.appendChild(el("line", { class: "curve-guide", x1: bestX.toFixed(1), y1: guideStart.toFixed(1), x2: bestX.toFixed(1), y2: guideEnd.toFixed(1) }));

        const hoverLine = el("line", { class: "curve-hover-line", x1: 44, y1: topY, x2: 44, y2: botY });
        svg.appendChild(hoverLine);

        const dots = cfg.val.map((v, i) => {
          const isBest = i === cfg.bestIndex;
          const dot = el("circle", {
            class: isBest ? "curve-dot curve-dot--best" : "curve-dot",
            cx: xAt(i).toFixed(1),
            cy: yAt(v).toFixed(1),
            r: isBest ? 4.2 : 2.5,
            style: `fill:${cfg.color}`
          });
          svg.appendChild(dot);
          return dot;
        });

        svg.appendChild(el("rect", { class: "curve-callout-bg", x: pillX.toFixed(1), y: pillY.toFixed(1), width: pillW, height: 19, rx: 4 }));
        svg.appendChild(el("text", {
          class: "curve-callout-text",
          x: (pillX + pillW / 2).toFixed(1),
          y: (pillY + 13).toFixed(1),
          "text-anchor": "middle",
          style: `fill:${cfg.color}`
        }, cfg.bestLabel));

        epochs12.forEach((ep, i) => {
          svg.appendChild(el("text", { x: xAt(i).toFixed(1), y: 98, "text-anchor": "middle" }, String(ep)));
        });
        if (key === "cnn") {
          svg.appendChild(el("text", { class: "axis-caption", x: 314, y: 112, "text-anchor": "middle" }, "Epoch"));
        }

        const hoverDotTrain = el("circle", { class: "curve-dot", r: 3.4, opacity: 0, style: `fill:${cfg.color}` });
        const hoverDotVal = el("circle", { class: "curve-dot curve-dot--best", r: 4.4, opacity: 0, style: `fill:${cfg.color}` });
        svg.appendChild(hoverDotTrain);
        svg.appendChild(hoverDotVal);

        const hit = el("rect", { class: "curve-hit", x: 32, y: topY - 6, width: 564, height: botY - topY + 22 });
        svg.appendChild(hit);

        hit.addEventListener("mousemove", (evt) => {
          const rect = svg.getBoundingClientRect();
          const svgX = ((evt.clientX - rect.left) / rect.width) * 600;
          const idx = Math.max(0, Math.min(11, Math.round(((svgX - 44) / (584 - 44)) * 11)));
          const x = xAt(idx);
          hoverLine.setAttribute("x1", x.toFixed(1));
          hoverLine.setAttribute("x2", x.toFixed(1));
          hoverLine.classList.add("is-active");

          if (idx < cfg.val.length) {
            if (cfg.train) {
              hoverDotTrain.setAttribute("cx", x.toFixed(1));
              hoverDotTrain.setAttribute("cy", yAt(cfg.train[idx]).toFixed(1));
              hoverDotTrain.setAttribute("opacity", "0.75");
            } else {
              hoverDotTrain.setAttribute("opacity", "0");
            }
            hoverDotVal.setAttribute("cx", x.toFixed(1));
            hoverDotVal.setAttribute("cy", yAt(cfg.val[idx]).toFixed(1));
            hoverDotVal.setAttribute("opacity", "1");
            dots.forEach((d, di) => d.setAttribute("r", di === idx ? 4.4 : (di === cfg.bestIndex ? 4.2 : 2.5)));
            const trainRow = cfg.train
              ? `<div class="chart-tooltip__row"><span class="chart-tooltip__name"><i class="chart-tooltip__dot" style="background:${cfg.color};opacity:0.45"></i>Latih</span><span>${formatVal(cfg.train[idx])}</span></div>`
              : "";
            const gapRow = cfg.train
              ? `<div class="chart-tooltip__row"><span class="chart-tooltip__name">Selisih</span><span>${formatVal(Math.abs(cfg.val[idx] - cfg.train[idx]))}</span></div>`
              : "";
            tooltip.innerHTML =
              `<div class="chart-tooltip__head">Epoch ${idx + 1}${idx === cfg.bestIndex ? ` · ${bestTag}` : ""}</div>` +
              `<div class="chart-tooltip__row"><span class="chart-tooltip__name"><i class="chart-tooltip__dot" style="background:${cfg.color}"></i>Validasi</span><span>${formatVal(cfg.val[idx])}</span></div>` +
              trainRow +
              gapRow;
          } else {
            hoverDotTrain.setAttribute("opacity", "0");
            hoverDotVal.setAttribute("opacity", "0");
            dots.forEach((d, di) => d.setAttribute("r", di === cfg.bestIndex ? 4.2 : 2.5));
            tooltip.innerHTML =
              `<div class="chart-tooltip__head">Epoch ${idx + 1}</div>` +
              `<div class="chart-tooltip__row"><span class="chart-tooltip__name">Status</span><span>Selesai di ep 10</span></div>`;
          }
          positionTooltip(stage, tooltip, x);
        });

        hit.addEventListener("mouseleave", () => {
          hoverLine.classList.remove("is-active");
          hoverDotTrain.setAttribute("opacity", "0");
          hoverDotVal.setAttribute("opacity", "0");
          dots.forEach((d, di) => d.setAttribute("r", di === cfg.bestIndex ? 4.2 : 2.5));
          tooltip.hidden = true;
        });
      });
    };

    renderMetricPanels({
      data: lossData,
      stagePrefix: "loss",
      svgAttr: "data-loss-chart",
      maxY: 3.60,
      ticks: [3.60, 1.80, 0.00],
      minorTicks: [2.70, 0.90],
      formatTick: (t) => t.toFixed(2),
      formatVal: (v) => v.toFixed(4),
      bestTag: "Terbaik",
      pillBelow: false
    });

    renderMetricPanels({
      data: accData,
      stagePrefix: "acc",
      svgAttr: "data-acc-panel",
      maxY: 100,
      ticks: [100, 50, 0],
      minorTicks: [75, 25],
      formatTick: (t) => `${t}%`,
      formatVal: (v) => `${v.toFixed(2)}%`,
      bestTag: "Tertinggi",
      pillBelow: true
    });
  })();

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
