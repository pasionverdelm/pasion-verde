(() => {
  const table = document.querySelector('#standings-table');
  if (!table) return;

  const selector = document.querySelector('#standings-view');
  const status = document.querySelector('#standings-status');
  const updated = document.querySelector('#standings-updated');
  const refresh = document.querySelector('#standings-refresh');
  const labels = {
    general: 'Tabla general',
    first: 'Primera vuelta',
    second: 'Segunda vuelta',
    points: 'Clasificación por puntos',
  };
  const baseColumns = [['position', 'Pos.'], ['name', 'Equipo']];
  const recordColumns = [
    ['wins', 'G'], ['losses', 'P'], ['percentage', 'PCT'],
    ['gamesBehind', 'JV'], ['streak', 'Racha'],
  ];
  const pointsColumns = [
    ['firstPoints', '1.ª vuelta'], ['secondPoints', '2.ª vuelta'],
    ['totalPoints', 'Total'],
  ];
  let tables = null;
  let busy = false;

  function render() {
    if (!tables) return;
    const key = selector.value;
    const columns = baseColumns.concat(key === 'points' ? pointsColumns : recordColumns);
    const heading = document.createElement('tr');
    for (const [, label] of columns) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      heading.append(cell);
    }
    const body = document.createElement('tbody');
    for (const team of tables[key]) {
      const row = document.createElement('tr');
      if (team.id === 'moc') row.className = 'standings-caneros';
      for (const [field] of columns) {
        const cell = document.createElement(field === 'name' ? 'th' : 'td');
        if (field === 'name') cell.scope = 'row';
        cell.textContent = team[field];
        row.append(cell);
      }
      body.append(row);
    }
    const caption = document.createElement('caption');
    caption.textContent = labels[key];
    const head = document.createElement('thead');
    head.append(heading);
    table.replaceChildren(caption, head, body);
    status.textContent = tables[key].length ? '' : 'La LMP aún no reporta datos para esta tabla.';
  }

  async function update() {
    if (busy || document.hidden) return;
    busy = true;
    refresh.disabled = true;
    try {
      const response = await fetch('/.netlify/functions/posiciones');
      if (!response.ok) throw new Error('Unavailable');
      const payload = await response.json();
      if (!Object.keys(labels).every(key => Array.isArray(payload.tables?.[key]))) {
        throw new Error('Invalid response');
      }
      tables = payload.tables;
      render();
      updated.textContent = 'Última consulta a LMP · ' + new Date(payload.checkedAt).toLocaleString(
        'es-MX', { timeZone: 'America/Mazatlan' },
      );
    } catch {
      status.textContent = tables
        ? 'No se pudo actualizar. Se conserva la última consulta exitosa.'
        : 'No se pudo cargar la tabla. Reintenta o consulta la fuente oficial.';
    } finally {
      busy = false;
      refresh.disabled = false;
    }
  }

  selector.addEventListener('change', render);
  refresh.addEventListener('click', update);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) update();
  });
  update();
  setInterval(update, 60000);
})();
