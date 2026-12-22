(() => {
  const page = document.body?.dataset?.demoPage;
  if (!page) return;

  const statusNode = document.querySelector("[data-demo-status]");
  const setStatus = (text) => {
    if (statusNode) statusNode.textContent = text;
  };

  const fetchJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`无法读取演示案例：${response.status}`);
    return response.json();
  };

  const fetchFile = async (url, name) => {
    const response = await fetch(encodeURI(url));
    if (!response.ok) throw new Error(`无法载入演示图片：${name}`);
    const blob = await response.blob();
    const type = blob.type && blob.type.startsWith("image/") ? blob.type : "image/webp";
    return new File([blob], name, { type });
  };

  const waitFor = async (check, timeoutMs = 8000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const value = check();
      if (value) return value;
      await new Promise((resolve) => window.setTimeout(resolve, 80));
    }
    throw new Error("演示工作台还没有准备好");
  };

  const renderRejoinCards = (cases) => {
    const grid = document.querySelector("[data-demo-grid]");
    if (!grid) return;
    grid.replaceChildren();
    cases.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "demo-card";
      button.dataset.demoId = item.id;
      button.innerHTML = `
        <span class="demo-card__thumbs">
          <img src="${item.fragmentA}" alt="${item.title} 残卷 A">
          <img src="${item.fragmentB}" alt="${item.title} 残卷 B">
          <img src="${item.panorama}" alt="${item.title} 保存全景">
        </span>
        <span class="demo-card__body">
          <small>${item.kind}</small>
          <strong>${item.title}</strong>
          <span>${item.summary}</span>
          <span class="demo-card__action">打开演示案例 →</span>
        </span>`;
      button.addEventListener("click", () => runRejoinCase(item));
      grid.append(button);
    });
  };

  const markActive = (id) => {
    document.querySelectorAll("[data-demo-id]").forEach((card) => {
      card.classList.toggle("is-active", card.dataset.demoId === id);
    });
  };

  const applyRejoinCase = (item) => {
    const inspector = document.querySelector("#rejoin-inspector");
    const fragA = document.querySelector(".inspection-fragment--a");
    const fragB = document.querySelector(".inspection-fragment--b");
    const panorama = document.querySelector(".inspection-panorama");
    if (fragA) {
      fragA.src = item.fragmentA;
      fragA.alt = `${item.title} · 残卷 A`;
    }
    if (fragB) {
      fragB.src = item.fragmentB;
      fragB.alt = `${item.title} · 残卷 B`;
    }
    if (panorama) {
      panorama.src = item.panorama;
      panorama.alt = `${item.title} · 保存全景`;
    }
    const metrics = {
      verdict: item.verdict,
      confidence: item.confidence,
      rotation: item.rotation,
      size: item.size,
    };
    Object.entries(metrics).forEach(([key, value]) => {
      const node = document.querySelector(`[data-metric="${key}"]`);
      if (node) node.textContent = value;
    });
    const reportTitle = document.querySelector("[data-report-title]");
    const reportBody = document.querySelector("[data-report-body]");
    const reportConfidence = document.querySelector("[data-report-confidence]");
    const offsetX = document.querySelector("[data-report-offset-x]");
    const offsetY = document.querySelector("[data-report-offset-y]");
    if (reportTitle) reportTitle.textContent = item.reportTitle;
    if (reportBody) reportBody.textContent = item.reportBody;
    if (reportConfidence) reportConfidence.textContent = String(item.confidence).replace("%", "");
    const confidenceUnit = document.querySelector("[data-report-confidence-unit]");
    if (confidenceUnit) confidenceUnit.hidden = !String(item.confidence).includes("%");
    if (offsetX) offsetX.textContent = item.offsetX;
    if (offsetY) offsetY.textContent = item.offsetY;
    document.querySelectorAll("[data-report-offset-note]").forEach((node) => {
      node.textContent = item.offsetNote || "保存样例指标";
    });
    const note = document.querySelector("[data-sample-note]");
    if (note) {
      note.hidden = false;
      note.textContent = item.note;
    }
    const hint = document.querySelector("[data-rejoin-hint]");
    if (hint) hint.textContent = item.hint || item.note;
    const lead = document.querySelector("[data-rejoin-lead]");
    if (lead) lead.textContent = `${item.title}：下面展示这组保存样例的残片、断边和全景。${item.note}`;
    const report = document.querySelector("#rejoin-report");
    const reportToggle = document.querySelector("[data-report-toggle]");
    if (report) report.hidden = false;
    if (reportToggle) {
      reportToggle.setAttribute("aria-expanded", "true");
      reportToggle.textContent = "收起分析报告";
    }
    if (inspector) {
      inspector.hidden = false;
      inspector.classList.add("is-visible");
      document.querySelector("[data-rejoin-console]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const runRejoinCase = async (item) => {
    markActive(item.id);
    setStatus(`正在载入演示案例：${item.title}`);
    window.DunhuangActiveDemoCase = item;
    try {
      const api = await waitFor(() => window.DunhuangRejoin);
      const fileA = await fetchFile(item.fragmentA, item.fragmentAName);
      const fileB = await fetchFile(item.fragmentB, item.fragmentBName);
      window.DunhuangDemoLoading = true;
      api.loadPair(fileA, fileB);
      window.DunhuangDemoLoading = false;
      applyRejoinCase(item);
      setStatus(`已放入 ${item.title}。正在打开保存的缀合结果。`);
      await api.start();
      applyRejoinCase(item);
      setStatus(`演示案例已打开：${item.title}。可切换并排观察、断边校准和全景参考。`);
    } catch (error) {
      applyRejoinCase(item);
      setStatus(`演示案例已直接展示保存结果：${error.message}`);
    }
  };

  const renderRestoreCards = (cases) => {
    const grid = document.querySelector("[data-demo-grid]");
    if (!grid) return;
    grid.replaceChildren();
    cases.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "demo-card";
      button.dataset.demoId = item.id;
      button.innerHTML = `
        <span class="demo-card__thumbs demo-card__thumbs--single">
          <img src="${item.image}" alt="${item.title} 输入残卷">
        </span>
        <span class="demo-card__body">
          <small>${item.kind}</small>
          <strong>${item.title}</strong>
          <span>${item.summary}</span>
          <span class="demo-card__action">打开演示案例 →</span>
        </span>`;
      button.addEventListener("click", () => runRestoreCase(item, false));
      grid.append(button);
    });
  };

  const runRestoreCase = async (item, openViewer) => {
    markActive(item.id);
    setStatus(`正在载入演示案例：${item.title}`);
    window.DunhuangActiveDemoCase = item;
    try {
      const api = await waitFor(() => window.DunhuangRestore);
      const file = await fetchFile(item.image, item.imageName);
      api.loadFile(file);
      setStatus("已放入保存残卷。正在打开文献证据、人工裁决、修复方案和结果复核。");
      await api.start();
      window.dispatchEvent(new CustomEvent(openViewer ? "restoration-demo-open-viewer" : "restoration-demo-open-all"));
      setStatus(`演示案例已打开：${item.title}。四个步骤都可以直接查看。`);
    } catch (error) {
      window.dispatchEvent(new CustomEvent("restoration-demo-open-all"));
      setStatus(`演示服务未完整跑完，已直接打开展示步骤：${error.message}`);
    }
  };

  const bindWorkbenchButtons = (cases) => {
    document.querySelectorAll("[data-demo-run]").forEach((button) => {
      button.addEventListener("click", () => {
        const first = cases[0];
        if (!first) return;
        if (page === "rejoin") runRejoinCase(first);
        else runRestoreCase(first, false);
      });
    });
    document.querySelectorAll("[data-demo-results]").forEach((button) => {
      button.addEventListener("click", () => {
        const first = cases[0];
        if (!first) return;
        if (page === "rejoin") runRejoinCase(first);
        else runRestoreCase(first, true);
      });
    });
    document.querySelectorAll("[data-workbench-run]").forEach((button) => {
      button.addEventListener("click", () => {
        if (page === "rejoin") window.DunhuangRejoin?.start();
        else window.DunhuangRestore?.start();
      });
    });
  };

  const boot = async () => {
    try {
      const catalog = await fetchJson("assets/demo-cases.json?v=20261222d");
      const cases = page === "rejoin" ? catalog.rejoin || [] : catalog.restoration || [];
      if (page === "rejoin") renderRejoinCards(cases);
      else renderRestoreCards(cases);
      bindWorkbenchButtons(cases);

      const params = new URLSearchParams(window.location.search);
      const requested = params.get("demo");
      const hashDemo = window.location.hash === "#demo" || window.location.hash.startsWith("#demo-");
      if (requested || hashDemo) {
        const selected = cases.find((item) => item.id === requested) || cases[0];
        if (selected) {
          if (page === "rejoin") await runRejoinCase(selected);
          else await runRestoreCase(selected, params.get("view") === "result");
        } else {
          document.querySelector("#demo")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    } catch (error) {
      setStatus(error.message);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
