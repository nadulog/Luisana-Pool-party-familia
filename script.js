(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var EVENT_DATE = new Date("2027-01-24T13:00:00-03:00");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Música ---------- */
  var audio = document.getElementById("invitationAudio");
  var audioToggle = document.getElementById("audioToggle");
  var audioAvailable = true;

  function setPlaying(playing) {
    audioToggle.classList.toggle("is-playing", playing);
    audioToggle.setAttribute("aria-pressed", String(playing));
    audioToggle.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }

  function playAudio() {
    if (!audioAvailable) return;
    var attempt = audio.play();
    if (attempt && attempt.then) {
      attempt.then(function () { setPlaying(true); }).catch(function () { setPlaying(false); });
    }
  }

  // Si todavía no hay archivo de música, el botón flotante no aparece.
  audio.addEventListener("error", function () {
    audioAvailable = false;
    audioToggle.hidden = true;
  });

  audioToggle.addEventListener("click", function () {
    if (audio.paused) {
      playAudio();
    } else {
      audio.pause();
      setPlaying(false);
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !audio.paused) {
      audio.pause();
      audio.dataset.resume = "1";
    } else if (!document.hidden && audio.dataset.resume) {
      delete audio.dataset.resume;
      playAudio();
    }
  });

  /* ---------- Intro ---------- */
  var intro = document.getElementById("intro");
  var introEnter = document.getElementById("introEnter");
  var main = document.getElementById("invitationMain");

  function ripplesAt(container, x, y, size) {
    [0, 1].forEach(function (n) {
      var r = document.createElement("span");
      r.className = "ripple" + (n ? " ripple--late" : "");
      r.style.left = x + "px";
      r.style.top = y + "px";
      if (size) r.style.width = size;
      container.appendChild(r);
      r.addEventListener("animationend", function () { r.remove(); });
    });
  }

  introEnter.addEventListener("click", function () {
    if (intro.classList.contains("is-leaving")) return;
    playAudio();
    // La onda sale del centro del botón de play.
    var b = introEnter.getBoundingClientRect();
    if (!reduceMotion) ripplesAt(intro, b.left + b.width / 2, b.top + b.height / 2);
    window.setTimeout(function () {
      intro.classList.add("is-leaving");
      document.body.classList.remove("intro-is-open");
    }, reduceMotion ? 0 : 350);
    window.setTimeout(function () {
      intro.hidden = true;
      main.focus({ preventScroll: true });
    }, reduceMotion ? 50 : 1600);
    if (audioAvailable) audioToggle.hidden = false;
  });

  /* ---------- Paneles que entran en pantalla ---------- */
  var panels = document.querySelectorAll(".panel");
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle("is-in", entry.isIntersecting);
      });
    }, { threshold: 0.18 });
    panels.forEach(function (panel) { observer.observe(panel); });
  } else {
    panels.forEach(function (panel) { panel.classList.add("is-in"); });
  }

  /* ---------- Cuenta regresiva ---------- */
  var units = {
    days: document.getElementById("days"),
    hours: document.getElementById("hours"),
    minutes: document.getElementById("minutes"),
    seconds: document.getElementById("seconds")
  };

  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function setUnit(el, value) {
    if (el.textContent === value) return;
    el.textContent = value;
    el.classList.remove("is-tick");
    void el.offsetWidth;
    el.classList.add("is-tick");
  }

  function tick() {
    var diff = Math.max(0, EVENT_DATE - Date.now());
    var s = Math.floor(diff / 1000);
    setUnit(units.days, pad(Math.floor(s / 86400)));
    setUnit(units.hours, pad(Math.floor((s % 86400) / 3600)));
    setUnit(units.minutes, pad(Math.floor((s % 3600) / 60)));
    setUnit(units.seconds, pad(s % 60));
    return diff > 0;
  }

  if (tick()) {
    var timer = window.setInterval(function () { if (!tick()) window.clearInterval(timer); }, 1000);
  }

  /* ---------- Ventanas (regalos y playlist) ---------- */
  function openModal(dialog) {
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.body.classList.add("modal-open");
  }

  function closeModal(dialog) {
    if (dialog.open && typeof dialog.close === "function") dialog.close();
    dialog.removeAttribute("open");
    document.body.classList.remove("modal-open");
  }

  document.querySelectorAll("[data-modal-open]").forEach(function (trigger) {
    var dialog = document.getElementById(trigger.dataset.modalOpen);
    trigger.addEventListener("click", function () { openModal(dialog); });
  });

  document.querySelectorAll("dialog").forEach(function (dialog) {
    dialog.addEventListener("close", function () { document.body.classList.remove("modal-open"); });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog || event.target.closest("[data-close]")) closeModal(dialog);
    });
  });

  document.querySelectorAll("[data-copy], [data-copy-href]").forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener("click", function () {
      var text = btn.dataset.copy
        ? document.getElementById(btn.dataset.copy).textContent.trim()
        : document.getElementById(btn.dataset.copyHref).href;
      var done = function () {
        btn.textContent = "¡Copiado!";
        btn.classList.add("is-copied");
        window.setTimeout(function () { btn.textContent = label; btn.classList.remove("is-copied"); }, 1800);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        try { document.execCommand("copy"); } catch (_e) { /* sin copia */ }
        area.remove();
        done();
      }
    });
  });
})();
