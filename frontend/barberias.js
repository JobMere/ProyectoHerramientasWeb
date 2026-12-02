// ================== ELEMENTOS ==================
const lista = document.getElementById("listaBarberias");
const estado = document.getElementById("estado");
const contador = document.getElementById("contador");
const selZona = document.getElementById("filtroZona");
const selServicio = document.getElementById("filtroServicio");
const destacadas = document.getElementById("barberiasDestacadas");

let ultimaBusqueda = 0;

// ================== CONSULTAS ==================

async function pedir(ruta) {
  const r = await fetch(AUTH_API + ruta);

  if (!r.ok) {
    throw new Error("Error " + r.status + " en " + ruta);
  }

  return r.json();
}

async function serviciosDe(barberiaId) {
  const servicios = await pedir(`/barberias/${barberiaId}/servicios`);
  return servicios.filter((s) => s.activo !== false);
}

async function calificacionDe(barberiaId) {
  try {
    const resenas = await pedir(`/barberias/${barberiaId}/resenas`);
    const cantidad = resenas.length;
    const promedio = cantidad
      ? resenas.reduce((total, r) => total + r.calificacion, 0) / cantidad
      : 0;

    return { cantidad, promedio };
  } catch (e) {
    return null;
  }
}

// ================== FILTROS ==================

async function cargarFiltros() {
  try {
    const [zonas, servicios] = await Promise.all([
      pedir("/zonas"),
      pedir("/servicios"),
    ]);

    zonas.forEach((z) => {
      selZona.add(new Option(z.nombre, z.idZona));
    });

    servicios.forEach((s) => {
      selServicio.add(new Option(s.nombre, s.idServicio));
    });
  } catch (e) {
    console.error(e);
  }
}

// ================== TARJETAS ==================

function fotoHTML(b, contenido = "") {
  const clase = b.fotoUrl ? "has-img" : "p" + ((b.idBarberia % 4) + 1);

  return `
    <div class="barber-photo ${clase}">
      <span>${esc(b.nombre)}</span>
      ${contenido}
    </div>
  `;
}

function aplicarFoto(card, b) {
  if (b.fotoUrl) {
    card.querySelector(".barber-photo").style.backgroundImage =
      `url(${JSON.stringify(b.fotoUrl)})`;
  }
}

function calificacionHTML(calificacion) {
  let texto = '<span class="text-secondary">Sin reseñas</span>';

  if (!calificacion) {
    texto = '<span class="text-secondary">No se pudieron cargar las reseñas</span>';
  } else if (calificacion.cantidad) {
    const { promedio, cantidad } = calificacion;
    texto = `${promedio.toFixed(1)}
      <span class="text-secondary">(${cantidad} ${cantidad === 1 ? "reseña" : "reseñas"})</span>`;
  }

  return `<i class="bi bi-star-fill"></i> ${texto}`;
}

function tarjetaHTML(b) {
  return `
    <div class="col-md-6 col-lg-4">
      <div class="barber-card h-100" data-id="${b.idBarberia}">
        ${fotoHTML(b)}
        <div class="barber-body">
          <div class="rating mb-1" data-rating>
            <i class="bi bi-star-fill"></i>
            <span class="text-secondary">Cargando reseñas…</span>
          </div>
          <div class="info mb-1">
            <i class="bi bi-geo-alt"></i>
            ${esc(b.zona)}${b.direccion ? " · " + esc(b.direccion) : ""}
          </div>
          ${b.horarioAtencion ? `
            <div class="info mb-1">
              <i class="bi bi-clock"></i> ${esc(b.horarioAtencion)}
            </div>
          ` : ""}
          ${b.telefono ? `
            <div class="info mb-2">
              <i class="bi bi-telephone"></i> ${esc(b.telefono)}
            </div>
          ` : ""}
          ${b.descripcion ? `<p class="small text-secondary mb-2">${esc(b.descripcion)}</p>` : ""}
          <div data-servicios class="mt-2">
            <span class="sin-datos">Cargando servicios…</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function pintarPrecios(card, barberiaId) {
  const contenido = card.querySelector("[data-servicios]");

  try {
    const servicios = await serviciosDe(barberiaId);
    contenido.innerHTML = servicios.length
      ? servicios.map((s) => `
          <div class="servicio-row">
            <span>${esc(s.servicio)}</span>
            <span class="precio">S/ ${Number(s.precio).toFixed(2)}</span>
          </div>
        `).join("")
      : '<span class="sin-datos">Aún sin servicios registrados</span>';
  } catch (e) {
    contenido.innerHTML = '<span class="sin-datos">No se pudieron cargar los servicios</span>';
  }
}

// ================== LISTADO ==================

async function cargarBarberias() {
  const busqueda = ++ultimaBusqueda;
  const params = new URLSearchParams();

  if (selZona.value) params.set("zonaId", selZona.value);
  if (selServicio.value) params.set("servicioId", selServicio.value);

  const query = params.toString();

  lista.innerHTML = "";
  contador.textContent = "Cargando…";
  estado.classList.add("d-none");
  estado.classList.remove("error");

  try {
    const barberias = await pedir("/barberias" + (query ? "?" + query : ""));
    if (busqueda !== ultimaBusqueda) return;

    const total = barberias.length;
    contador.textContent = total + (total === 1 ? " barbería encontrada" : " barberías encontradas");

    if (!total) {
      estado.textContent = "No hay barberías que coincidan con tu búsqueda.";
      estado.classList.remove("d-none");
      return;
    }

    lista.innerHTML = barberias.map(tarjetaHTML).join("");

    barberias.forEach((b) => {
      const card = lista.querySelector(`[data-id="${b.idBarberia}"]`);
      aplicarFoto(card, b);
      pintarPrecios(card, b.idBarberia);
      calificacionDe(b.idBarberia).then((calificacion) => {
        card.querySelector("[data-rating]").innerHTML = calificacionHTML(calificacion);
      });
    });
  } catch (e) {
    if (busqueda !== ultimaBusqueda) return;

    console.error(e);
    contador.textContent = "";
    estado.textContent = "No se pudo cargar el catálogo. Verifica que el backend esté corriendo en " + AUTH_API;
    estado.classList.add("error");
    estado.classList.remove("d-none");
  }
}

// ================== DESTACADAS ==================

function destacadaHTML({ barberia: b, calificacion }) {
  return `
    <div class="col-md-6 col-lg-3">
      <div class="barber-card" data-id="${b.idBarberia}">
        ${fotoHTML(b, '<div class="fav"><i class="bi bi-heart"></i></div>')}
        <div class="barber-body">
          <div class="rating mb-1">${calificacionHTML(calificacion)}</div>
          <div class="location mb-2"><i class="bi bi-geo-alt"></i> ${esc(b.zona)}</div>
          <div class="d-flex flex-wrap gap-2" data-servicios></div>
        </div>
      </div>
    </div>
  `;
}

async function completarDestacada(b) {
  const card = destacadas.querySelector(`[data-id="${b.idBarberia}"]`);
  aplicarFoto(card, b);
  const etiquetas = card.querySelector("[data-servicios]");

  try {
    const servicios = await serviciosDe(b.idBarberia);
    etiquetas.innerHTML = servicios.slice(0, 3).map((s) =>
      `<span class="badge-tag">${esc(s.servicio)}</span>`
    ).join("");
  } catch (e) {
    etiquetas.textContent = "No se pudieron cargar los servicios";
  }
}

async function cargarDestacadas() {
  const mensaje = destacadas.querySelector("[role=status]");

  try {
    const barberias = await pedir("/barberias");
    if (!barberias.length) {
      mensaje.textContent = "Aún no hay barberías registradas.";
      return;
    }

    const valoradas = await Promise.all(barberias.map(async (barberia) => ({
      barberia,
      calificacion: await calificacionDe(barberia.idBarberia),
    })));

    const primeras = valoradas.sort((a, b) =>
      (b.calificacion?.promedio ?? 0) - (a.calificacion?.promedio ?? 0)
      || (b.calificacion?.cantidad ?? 0) - (a.calificacion?.cantidad ?? 0)
    ).slice(0, 4);

    destacadas.innerHTML = primeras.map(destacadaHTML).join("");
    primeras.forEach(({ barberia }) => completarDestacada(barberia));
  } catch (e) {
    console.error(e);
    mensaje.textContent = "No se pudieron cargar las barberías.";
  }
}

// ================== INICIO ==================

if (lista) {
  document.getElementById("filtrosForm").addEventListener("submit", (e) => {
    e.preventDefault();
    cargarBarberias();
  });

  document.getElementById("limpiarFiltros").addEventListener("click", () => {
    selZona.value = "";
    selServicio.value = "";
    cargarBarberias();
  });

  cargarFiltros();
  cargarBarberias();
}

if (destacadas) cargarDestacadas();
