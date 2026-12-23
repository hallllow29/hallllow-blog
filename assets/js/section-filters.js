export function mountRegister() {
  const query = document.getElementById('register-query');
  if (!query) return;
  const level = document.getElementById('register-level');
  const groups = document.querySelectorAll('.register-group');
  function filter() {
    const term = query.value.trim().toLowerCase();
    let matched = 0;
    for (const group of groups) {
      const selected = !level.value || group.dataset.level === level.value;
      let count = 0;
      for (const row of group.querySelectorAll('li')) {
        row.hidden = !selected || !row.dataset.search.includes(term);
        if (!row.hidden) count++;
      }
      group.hidden = count === 0;
      group.querySelector('h3 small').textContent = count;
      matched += count;
    }
    document.getElementById('register-count').textContent = matched;
    document.getElementById('register-empty').hidden = matched > 0;
  }
  query.addEventListener('input', filter);
  level.addEventListener('change', filter);
}

export function mountResearch() {
  var input = document.getElementById("wuSearch");
  if (!input) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll(".wu-card"));
  var groups = Array.prototype.slice.call(document.querySelectorAll("[data-group]"));
  var none = document.getElementById("wuNoResults");
  input.addEventListener("input", function () {
    var q = input.value.trim().toLowerCase();
    var any = false;
    cards.forEach(function (c) {
      var hit = !q || c.getAttribute("data-search").indexOf(q) !== -1;
      c.style.display = hit ? "" : "none";
      if (hit) any = true;
    });
    groups.forEach(function (g) {
      var visible = g.querySelectorAll('.wu-card:not([style*="display: none"])').length;
      g.style.display = visible ? "" : "none";
    });
    none.hidden = any;
  });
}
