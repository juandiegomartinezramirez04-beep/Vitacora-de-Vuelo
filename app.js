const generosIniciales = ["Rock", "Salsa", "Pop", "Electrónica"];
const cancionesIniciales = [
  {
    id: crearIdSeguro(),
    titulo: "De Música Ligera",
    artista: "Soda Stereo",
    genero: "Rock",
    youtube: "https://www.youtube.com/watch?v=OX-us7PEfkc",
    favorita: true,
  },
  {
    id: crearIdSeguro(),
    titulo: "Llorarás",
    artista: "Oscar D'León",
    genero: "Salsa",
    youtube: "",
    favorita: false,
  },
];

const CLAVES = {
  generos: "musicoteca_generos",
  canciones: "musicoteca_canciones",
  borrador: "musicoteca_borrador_cancion",
  vista: "musicoteca_vista_activa",
};

function crearIdSeguro() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Estado global
const TAMANO_PAGINA = 60;
let limiteVisible = TAMANO_PAGINA;
let soloFavoritas = false;
let carpetaActiva = "Todas";
let idEditando = null;
let generoEditando = null;
let timerBusqueda = null;
let idArrastrandoCancion = null;
let generoArrastrando = null;

let generos = JSON.parse(localStorage.getItem(CLAVES.generos)) || generosIniciales;
let canciones = JSON.parse(localStorage.getItem(CLAVES.canciones)) || cancionesIniciales;

// Restaurar última vista si hubo recarga
const vistaGuardada = JSON.parse(localStorage.getItem(CLAVES.vista) || "null");
if (vistaGuardada) {
  soloFavoritas = Boolean(vistaGuardada.soloFavoritas);
  carpetaActiva = vistaGuardada.carpetaActiva || "Todas";
}

// Referencias DOM
const elSidebar = document.getElementById("sidebar");
const elMenuOverlay = document.getElementById("menuOverlay");
const elMainContent = document.getElementById("mainContent");
const elListaGeneros = document.getElementById("listaGeneros");
const elListaFavGeneros = document.getElementById("listaFavoritasGeneros");
const elListaCanciones = document.getElementById("listaCanciones");
const elBuscador = document.getElementById("buscador");
const elTituloVista = document.getElementById("tituloVista");
const elSubtituloVista = document.getElementById("subtituloVista");
const elCountTodas = document.getElementById("countTodas");
const elCountFav = document.getElementById("countFav");
const elPaginacion = document.getElementById("paginacion");
const elBtnCargarMas = document.getElementById("btnCargarMas");

// Modal canción
const elModal = document.getElementById("modalCancion");
const elModalTitulo = document.getElementById("modalTitulo");
const elEstadoBorrador = document.getElementById("estadoBorrador");
const elForm = document.getElementById("formCancion");
const inputTitulo = document.getElementById("inputTitulo");
const inputArtista = document.getElementById("inputArtista");
const inputGenero = document.getElementById("inputGenero");
const inputYoutube = document.getElementById("inputYoutube");
const inputFavorita = document.getElementById("inputFavorita");

// Modal carpeta
const elModalGenero = document.getElementById("modalGenero");
const elFormGenero = document.getElementById("formGenero");
const inputNombreGenero = document.getElementById("inputNombreGenero");

// Barra inferior
const barThumb = document.getElementById("barThumb");
const barTitle = document.getElementById("barTitle");
const barArtist = document.getElementById("barArtist");
const barOpenYt = document.getElementById("barOpenYt");

function abrirMenuMovil() {
  elSidebar.classList.add("open");
  elMenuOverlay.classList.remove("hidden");
}

function cerrarMenuMovil() {
  elSidebar.classList.remove("open");
  elMenuOverlay.classList.add("hidden");
}

function guardarDatos() {
  try {
    localStorage.setItem(CLAVES.generos, JSON.stringify(generos));
    localStorage.setItem(CLAVES.canciones, JSON.stringify(canciones));
  } catch {
    elSubtituloVista.textContent = "Aviso: almacenamiento local lleno. Usa Respaldar (.json).";
  }
}

function guardarVista() {
  localStorage.setItem(CLAVES.vista, JSON.stringify({ soloFavoritas, carpetaActiva }));
}

function guardarBorrador() {
  const tieneAlgo =
    inputTitulo.value.trim() ||
    inputArtista.value.trim() ||
    inputYoutube.value.trim() ||
    inputFavorita.checked;

  if (!tieneAlgo && !idEditando) {
    localStorage.removeItem(CLAVES.borrador);
    elEstadoBorrador.classList.add("hidden");
    return;
  }

  const borrador = {
    idEditando,
    titulo: inputTitulo.value,
    artista: inputArtista.value,
    genero: inputGenero.value,
    youtube: inputYoutube.value,
    favorita: inputFavorita.checked,
    abierto: !elModal.classList.contains("hidden"),
  };

  localStorage.setItem(CLAVES.borrador, JSON.stringify(borrador));
  elEstadoBorrador.classList.remove("hidden");
}

function limpiarBorrador() {
  localStorage.removeItem(CLAVES.borrador);
  elEstadoBorrador.classList.add("hidden");
}

function restaurarBorradorSiExiste() {
  const raw = localStorage.getItem(CLAVES.borrador);
  if (!raw) return;
  try {
    const b = JSON.parse(raw);
    if (!b || !b.abierto) return;
    renderSelectGeneros();
    idEditando = b.idEditando || null;
    elModalTitulo.textContent = idEditando ? "Editar canción" : "Agregar canción";
    inputTitulo.value = b.titulo || "";
    inputArtista.value = b.artista || "";
    if (b.genero && generos.includes(b.genero)) inputGenero.value = b.genero;
    inputYoutube.value = b.youtube || "";
    inputFavorita.checked = Boolean(b.favorita);
    elEstadoBorrador.classList.remove("hidden");
    elModal.classList.remove("hidden");
  } catch {
    limpiarBorrador();
  }
}

function obtenerUrlYoutube(cancion) {
  if (cancion.youtube && cancion.youtube.trim() !== "") {
    return cancion.youtube.trim();
  }
  const query = encodeURIComponent(`${cancion.titulo} ${cancion.artista}`);
  return `https://www.youtube.com/results?search_query=${query}`;
}

function obtenerMiniaturaYoutube(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://img.youtube.com/vi/${match[1]}/mqdefault.jpg` : null;
}

function actualizarBarraInferior(cancion) {
  const url = obtenerUrlYoutube(cancion);
  const thumb = obtenerMiniaturaYoutube(cancion.youtube);

  barTitle.textContent = cancion.titulo;
  barArtist.textContent = `${cancion.artista} • ${cancion.genero}`;
  barOpenYt.href = url;
  barOpenYt.classList.remove("hidden");

  if (thumb) {
    barThumb.src = thumb;
    barThumb.classList.remove("hidden");
  } else {
    barThumb.classList.add("hidden");
  }
}

function moverCancion(id, direccion) {
  const idx = canciones.findIndex((c) => c.id === id);
  if (idx === -1) return;
  const nuevoIdx = idx + direccion;
  if (nuevoIdx < 0 || nuevoIdx >= canciones.length) return;

  const [item] = canciones.splice(idx, 1);
  canciones.splice(nuevoIdx, 0, item);
  guardarDatos();
  renderCanciones(false);
}

function moverGenero(genero, direccion) {
  const idx = generos.indexOf(genero);
  if (idx === -1) return;
  const nuevoIdx = idx + direccion;
  if (nuevoIdx < 0 || nuevoIdx >= generos.length) return;

  const [item] = generos.splice(idx, 1);
  generos.splice(nuevoIdx, 0, item);
  guardarDatos();
  renderSidebar();
}

function crearFilaCancion(cancion) {
  const urlYt = obtenerUrlYoutube(cancion);
  const thumb = obtenerMiniaturaYoutube(cancion.youtube);

  const row = document.createElement("article");
  row.className = `song-row ${cancion.favorita ? "favorita" : ""}`;
  row.draggable = true;

  row.innerHTML = `
    <div class="row-thumb">
      ${thumb ? `<img src="${thumb}" alt="${cancion.titulo}" loading="lazy" decoding="async" />` : `<div class="cover-fallback">♫</div>`}
    </div>
    <div class="row-info">
      <div class="song-title">${cancion.titulo}</div>
      <div class="song-meta">${cancion.artista} • ${cancion.genero}</div>
    </div>
    <div class="row-actions">
      <button class="action-btn btn-up" type="button" title="Subir">↑</button>
      <button class="action-btn btn-down" type="button" title="Bajar">↓</button>
      <button class="action-btn btn-fav" type="button" title="Favorita">${cancion.favorita ? "💚" : "🤍"}</button>
      <button class="action-btn btn-edit" type="button" title="Editar">✏️</button>
      <button class="action-btn btn-del" type="button" title="Eliminar">🗑️</button>
      <a class="play-mini" href="${urlYt}" target="_blank" rel="noopener noreferrer" title="Abrir en YouTube">▶</a>
    </div>
  `;

  // Arrastrar en escritorio
  row.addEventListener("dragstart", () => {
    idArrastrandoCancion = cancion.id;
  });
  row.addEventListener("dragover", (e) => {
    e.preventDefault();
    row.classList.add("drag-over");
  });
  row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
  row.addEventListener("drop", (e) => {
    e.preventDefault();
    row.classList.remove("drag-over");
    if (!idArrastrandoCancion || idArrastrandoCancion === cancion.id) return;
    const fromIdx = canciones.findIndex((c) => c.id === idArrastrandoCancion);
    const toIdx = canciones.findIndex((c) => c.id === cancion.id);
    if (fromIdx === -1 || toIdx === -1) return;
    const [item] = canciones.splice(fromIdx, 1);
    canciones.splice(toIdx, 0, item);
    idArrastrandoCancion = null;
    guardarDatos();
    renderCanciones(false);
  });

  row.addEventListener("click", (e) => {
    if (!e.target.closest("button") && !e.target.closest("a")) {
      actualizarBarraInferior(cancion);
    }
  });

  row.querySelector(".btn-up").addEventListener("click", () => moverCancion(cancion.id, -1));
  row.querySelector(".btn-down").addEventListener("click", () => moverCancion(cancion.id, 1));

  row.querySelector(".btn-fav").addEventListener("click", () => {
    cancion.favorita = !cancion.favorita;
    guardarDatos();
    renderTodo(false);
  });

  row.querySelector(".btn-edit").addEventListener("click", () => abrirModal(cancion));

  row.querySelector(".btn-del").addEventListener("click", () => {
    canciones = canciones.filter((c) => c.id !== cancion.id);
    guardarDatos();
    renderTodo(false);
  });

  return row;
}

function renderSidebar() {
  const conteoPorGenero = {};
  const conteoFavPorGenero = {};
  let totalFav = 0;

  for (let i = 0; i < canciones.length; i++) {
    const c = canciones[i];
    conteoPorGenero[c.genero] = (conteoPorGenero[c.genero] || 0) + 1;
    if (c.favorita) {
      totalFav++;
      conteoFavPorGenero[c.genero] = (conteoFavPorGenero[c.genero] || 0) + 1;
    }
  }

  elCountTodas.textContent = canciones.length;
  elCountFav.textContent = totalFav;

  document.querySelector('.sidebar .nav-item[data-folder="Todas"]')
    .classList.toggle("active", !soloFavoritas && carpetaActiva === "Todas");

  document.getElementById("btnFavoritasToggle")
    .classList.toggle("active", soloFavoritas && carpetaActiva === "Favoritas");

  // Subcarpetas de Favoritas
  elListaFavGeneros.classList.toggle("hidden", !soloFavoritas);
  elListaFavGeneros.innerHTML = "";
  if (soloFavoritas) {
    const fragFav = document.createDocumentFragment();
    generos.forEach((genero) => {
      const cantidadFav = conteoFavPorGenero[genero] || 0;
      if (cantidadFav === 0) return;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nav-item ${soloFavoritas && carpetaActiva === genero ? "active" : ""}`;
      btn.innerHTML = `<span>📁</span> <span class="genre-name">${genero}</span> <span class="badge-count">${cantidadFav}</span>`;
      btn.addEventListener("click", () => {
        soloFavoritas = true;
        carpetaActiva = genero;
        limiteVisible = TAMANO_PAGINA;
        guardarVista();
        cerrarMenuMovil();
        renderTodo(true);
      });
      fragFav.appendChild(btn);
    });
    elListaFavGeneros.appendChild(fragFav);
  }

  // Carpetas normales con editar y reordenar
  elListaGeneros.innerHTML = "";
  const fragGen = document.createDocumentFragment();
  generos.forEach((genero) => {
    const cantidad = conteoPorGenero[genero] || 0;
    const row = document.createElement("div");
    row.className = "genre-row";
    row.draggable = true;

    row.innerHTML = `
      <button type="button" class="nav-item ${!soloFavoritas && carpetaActiva === genero ? "active" : ""}">
        <span>📁</span>
        <span class="genre-name">${genero}</span>
        <span class="badge-count">${cantidad}</span>
      </button>
      <div class="mini-controls">
        <button type="button" class="mini-btn btn-g-up" title="Subir carpeta">↑</button>
        <button type="button" class="mini-btn btn-g-down" title="Bajar carpeta">↓</button>
        <button type="button" class="mini-btn btn-g-edit" title="Renombrar carpeta">✏️</button>
      </div>
    `;

    row.querySelector(".nav-item").addEventListener("click", () => {
      soloFavoritas = false;
      carpetaActiva = genero;
      limiteVisible = TAMANO_PAGINA;
      guardarVista();
      cerrarMenuMovil();
      renderTodo(true);
    });

    row.querySelector(".btn-g-up").addEventListener("click", () => moverGenero(genero, -1));
    row.querySelector(".btn-g-down").addEventListener("click", () => moverGenero(genero, 1));
    row.querySelector(".btn-g-edit").addEventListener("click", () => abrirModalGenero(genero));

    row.addEventListener("dragstart", () => {
      generoArrastrando = genero;
    });
    row.addEventListener("dragover", (e) => {
      e.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      if (!generoArrastrando || generoArrastrando === genero) return;
      const fromIdx = generos.indexOf(generoArrastrando);
      const toIdx = generos.indexOf(genero);
      if (fromIdx === -1 || toIdx === -1) return;
      const [item] = generos.splice(fromIdx, 1);
      generos.splice(toIdx, 0, item);
      generoArrastrando = null;
      guardarDatos();
      renderSidebar();
    });

    fragGen.appendChild(row);
  });
  elListaGeneros.appendChild(fragGen);
}

function renderSelectGeneros() {
  inputGenero.innerHTML = "";
  generos.forEach((g) => {
    const option = document.createElement("option");
    option.value = g;
    option.textContent = g;
    inputGenero.appendChild(option);
  });
}

function renderCanciones(resetScroll = false) {
  const texto = elBuscador.value.toLowerCase().trim();

  if (soloFavoritas) {
    if (carpetaActiva === "Favoritas") {
      elTituloVista.textContent = "Tus favoritas";
      elSubtituloVista.textContent = "Abre ☰ para entrar a cada subcarpeta de género.";
    } else {
      elTituloVista.textContent = `Favoritas · ${carpetaActiva}`;
      elSubtituloVista.textContent = `Tus canciones favoritas dentro de ${carpetaActiva}.`;
    }
  } else if (carpetaActiva === "Todas") {
    elTituloVista.textContent = "Todas tus canciones";
    elSubtituloVista.textContent = "Usa ↑ / ↓ (o arrastra en PC) para ordenar tus canciones.";
  } else {
    elTituloVista.textContent = carpetaActiva;
    elSubtituloVista.textContent = `Canciones dentro de la carpeta ${carpetaActiva}.`;
  }

  const filtradas = canciones.filter((c) => {
    if (soloFavoritas && !c.favorita) return false;
    if (carpetaActiva !== "Todas" && carpetaActiva !== "Favoritas" && c.genero !== carpetaActiva) {
      return false;
    }
    if (texto === "") return true;
    return (
      c.titulo.toLowerCase().includes(texto) ||
      c.artista.toLowerCase().includes(texto) ||
      c.genero.toLowerCase().includes(texto)
    );
  });

  elListaCanciones.innerHTML = "";

  if (filtradas.length === 0) {
    elPaginacion.classList.add("hidden");
    elListaCanciones.innerHTML = `<div class="empty-state">No hay canciones aquí todavía. Usa el botón <strong>+</strong> para agregar.</div>`;
    return;
  }

  const visibles = filtradas.slice(0, limiteVisible);
  const fragment = document.createDocumentFragment();
  visibles.forEach((cancion) => fragment.appendChild(crearFilaCancion(cancion)));
  elListaCanciones.appendChild(fragment);

  const restantes = filtradas.length - visibles.length;
  if (restantes > 0) {
    elPaginacion.classList.remove("hidden");
    elBtnCargarMas.textContent = `Cargar más (${restantes} restantes)`;
  } else {
    elPaginacion.classList.add("hidden");
  }

  if (resetScroll && elMainContent) {
    elMainContent.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function renderTodo(resetScroll = false) {
  renderSidebar();
  renderCanciones(resetScroll);
}

function abrirModal(cancion = null) {
  renderSelectGeneros();
  if (cancion) {
    idEditando = cancion.id;
    elModalTitulo.textContent = "Editar canción";
    inputTitulo.value = cancion.titulo;
    inputArtista.value = cancion.artista;
    inputGenero.value = cancion.genero;
    inputYoutube.value = cancion.youtube || "";
    inputFavorita.checked = cancion.favorita;
  } else {
    idEditando = null;
    elModalTitulo.textContent = "Agregar canción";
    elForm.reset();
    if (generos.includes(carpetaActiva)) {
      inputGenero.value = carpetaActiva;
    }
    if (soloFavoritas) {
      inputFavorita.checked = true;
    }
  }
  cerrarMenuMovil();
  elModal.classList.remove("hidden");
  guardarBorrador();
  setTimeout(() => inputTitulo.focus(), 50);
}

function cerrarModalSolo() {
  // No borra el borrador: si sales a buscar el link, sigue ahí
  elModal.classList.add("hidden");
  const raw = localStorage.getItem(CLAVES.borrador);
  if (raw) {
    try {
      const b = JSON.parse(raw);
      b.abierto = false;
      localStorage.setItem(CLAVES.borrador, JSON.stringify(b));
    } catch {
      // ignorar
    }
  }
}

function abrirModalGenero(nombreGenero) {
  generoEditando = nombreGenero;
  inputNombreGenero.value = nombreGenero;
  cerrarMenuMovil();
  elModalGenero.classList.remove("hidden");
  setTimeout(() => inputNombreGenero.focus(), 50);
}

function cerrarModalGenero() {
  elModalGenero.classList.add("hidden");
  generoEditando = null;
}

// Autoguardado del borrador mientras escribes
[inputTitulo, inputArtista, inputGenero, inputYoutube, inputFavorita].forEach((campo) => {
  campo.addEventListener("input", guardarBorrador);
  campo.addEventListener("change", guardarBorrador);
});

// Eventos de menú móvil
document.getElementById("btnAbrirMenu").addEventListener("click", abrirMenuMovil);
document.getElementById("btnCerrarMenu").addEventListener("click", cerrarMenuMovil);
elMenuOverlay.addEventListener("click", cerrarMenuMovil);

// Navegación principal
document.querySelector('.sidebar .nav-item[data-folder="Todas"]').addEventListener("click", () => {
  soloFavoritas = false;
  carpetaActiva = "Todas";
  limiteVisible = TAMANO_PAGINA;
  guardarVista();
  cerrarMenuMovil();
  renderTodo(true);
});

document.getElementById("btnFavoritasToggle").addEventListener("click", () => {
  soloFavoritas = true;
  carpetaActiva = "Favoritas";
  limiteVisible = TAMANO_PAGINA;
  guardarVista();
  cerrarMenuMovil();
  renderTodo(true);
});

elBtnCargarMas.addEventListener("click", () => {
  limiteVisible += TAMANO_PAGINA;
  renderCanciones(false);
});

document.getElementById("btnAgregarCancion").addEventListener("click", () => {
  const raw = localStorage.getItem(CLAVES.borrador);
  if (raw) {
    try {
      const b = JSON.parse(raw);
      if (b && (b.titulo || b.artista || b.youtube)) {
        b.abierto = true;
        localStorage.setItem(CLAVES.borrador, JSON.stringify(b));
        restaurarBorradorSiExiste();
        return;
      }
    } catch {
      // continuar con modal limpio
    }
  }
  abrirModal();
});

document.getElementById("btnCancelar").addEventListener("click", cerrarModalSolo);
document.getElementById("btnDescartarBorrador").addEventListener("click", () => {
  elForm.reset();
  idEditando = null;
  limpiarBorrador();
  cerrarModalSolo();
});

elModal.addEventListener("click", (e) => {
  if (e.target === elModal) cerrarModalSolo();
});

// Guardar carpeta editada
elFormGenero.addEventListener("submit", (e) => {
  e.preventDefault();
  const nuevoNombre = inputNombreGenero.value.trim();
  if (!nuevoNombre || !generoEditando) return;

  if (nuevoNombre !== generoEditando && !generos.includes(nuevoNombre)) {
    const idx = generos.indexOf(generoEditando);
    if (idx !== -1) generos[idx] = nuevoNombre;

    canciones = canciones.map((c) =>
      c.genero === generoEditando ? { ...c, genero: nuevoNombre } : c
    );

    if (carpetaActiva === generoEditando) {
      carpetaActiva = nuevoNombre;
      guardarVista();
    }
    guardarDatos();
    renderTodo(false);
  }
  cerrarModalGenero();
});

document.getElementById("btnCancelarGenero").addEventListener("click", cerrarModalGenero);
elModalGenero.addEventListener("click", (e) => {
  if (e.target === elModalGenero) cerrarModalGenero();
});

document.getElementById("btnNuevoGenero").addEventListener("click", () => {
  const nuevo = prompt("Nombre del nuevo género:");
  if (!nuevo) return;
  const limpio = nuevo.trim();
  if (limpio && !generos.includes(limpio)) {
    generos.push(limpio);
    guardarDatos();
    renderTodo(false);
  }
});

elForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const datos = {
    titulo: inputTitulo.value.trim(),
    artista: inputArtista.value.trim(),
    genero: inputGenero.value,
    youtube: inputYoutube.value.trim(),
    favorita: inputFavorita.checked,
  };

  if (idEditando) {
    const idx = canciones.findIndex((c) => c.id === idEditando);
    if (idx !== -1) canciones[idx] = { ...canciones[idx], ...datos };
  } else {
    canciones.unshift({ id: crearIdSeguro(), ...datos });
  }

  guardarDatos();
  limpiarBorrador();
  idEditando = null;
  elModal.classList.add("hidden");
  renderTodo(false);
});

elBuscador.addEventListener("input", () => {
  clearTimeout(timerBusqueda);
  timerBusqueda = setTimeout(() => {
    limiteVisible = TAMANO_PAGINA;
    renderCanciones(false);
  }, 180);
});

// Exportar respaldo .json
document.getElementById("btnExportar").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ generos, canciones }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mi-musicoteca-respaldo.json";
  a.click();
});

// Importar respaldo .json
document.getElementById("inputImportar").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (Array.isArray(data.generos) && Array.isArray(data.canciones)) {
        generos = data.generos;
        canciones = data.canciones;
        limiteVisible = TAMANO_PAGINA;
        guardarDatos();
        cerrarMenuMovil();
        renderTodo(true);
        elSubtituloVista.textContent = "Respaldo cargado correctamente.";
      } else {
        elSubtituloVista.textContent = "El archivo no tiene un formato válido.";
      }
    } catch {
      elSubtituloVista.textContent = "No se pudo leer el archivo JSON.";
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

// Mantener borrador al salir a otra app / pestaña
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && !elModal.classList.contains("hidden")) {
    guardarBorrador();
  }
});

// Inicio
renderTodo(false);
restaurarBorradorSiExiste();
