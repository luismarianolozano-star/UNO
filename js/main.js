import { crearRed } from "./red.js";
import { crearPartidaUno } from "./partidaUno.js";
import { crearUnoUI } from "./unoUI.js";
import { AVATARES_BASE, procesarFotoArchivo, guardarAvatarPreset, obtenerAvatarGuardado } from "./avatares.js";

const $ = (id) => document.getElementById(id);

let avatarActual = obtenerAvatarGuardado();
let acumularCartas = true;
let jugadoresSala = [];
let partida = null;

$("btn-volver-portal").onclick = (e) => {
  const enJuego = $("pantalla-inicio").classList.contains("oculto");
  if (enJuego && !confirm("¿Seguro que querés salir y volver al menú de juegos?")) e.preventDefault();
};

const unoUI = crearUnoUI({
  onAccion(accion) {
    red.enviarAccionJuego(accion);
  }
});

const red = crearRed({
  onJugadorEntra(jugador) {
    if (jugadoresSala.length >= 8) return false;
    // Evitar duplicados y asegurar que tenga su id de PeerJS
    if (!jugadoresSala.some((j) => j.id === jugador.id)) {
      jugadoresSala.push(jugador);
    }
    red.difundirLobby({ jugadores: jugadoresSala });
    return true;
  },
  onJugadorSale(id) {
    jugadoresSala = jugadoresSala.filter((j) => j.id !== id);
    red.difundirLobby({ jugadores: jugadoresSala });
  },
  onPedidoCambioEquipo() {},
  onEstadoLobby(estado) {
    renderizarLobby(estado);
  },
  onIniciarJuego() {
    $("pantalla-lobby").classList.add("oculto");
    $("pantalla-mesa").classList.remove("oculto");
  },
  onEstadoPartida(estadoPartida) {
    unoUI.renderizar(estadoPartida, red.obtenerMiId(), red.soyHost());
  },
  onAccionJuego(playerId, accion) {
    if (partida && partida.procesarAccion(playerId, accion)) {
      red.difundirEstadoPartida(partida);
    }
  },
  onError(msg) {
    alert(msg);
  }
});

// --- Avatares ---
function renderAvatar(av, grande = false) {
  const inner = av.startsWith("data:image") ? `<img src="${av}" />` : av;
  return `<div class="avatar-circulo ${grande ? "grande" : ""}">${inner}</div>`;
}
function actualizarPreview() {
  $("preview-avatar").outerHTML = renderAvatar(avatarActual, true).replace('class="avatar-circulo', 'id="preview-avatar" class="avatar-circulo');
}
$("lista-presets").innerHTML = AVATARES_BASE.map((a) => `<button type="button" class="btn-preset" data-e="${a.emoji}">${a.emoji}</button>`).join("");
$("lista-presets").querySelectorAll(".btn-preset").forEach((b) => {
  b.onclick = () => { avatarActual = guardarAvatarPreset(b.dataset.e); actualizarPreview(); };
});
$("input-foto").onchange = async (e) => {
  if (e.target.files[0]) { avatarActual = await procesarFotoArchivo(e.target.files[0]); actualizarPreview(); }
};
actualizarPreview();

// --- Navegación y Sala ---
$("selector-acumular-uno").querySelectorAll(".opcion").forEach((btn) => {
  btn.onclick = () => {
    $("selector-acumular-uno").querySelectorAll(".opcion").forEach((b) => b.classList.remove("activa"));
    btn.classList.add("activa");
    acumularCartas = btn.dataset.valor === "si";
  };
});
$("btn-abrir-crear").onclick = () => { $("menu-principal").classList.add("oculto"); $("panel-crear").classList.remove("oculto"); };
$("btn-volver-crear").onclick = () => { $("panel-crear").classList.add("oculto"); $("menu-principal").classList.remove("oculto"); };
$("btn-abrir-unir").onclick = () => { $("menu-principal").classList.add("oculto"); $("panel-unir").classList.remove("oculto"); };
$("btn-volver-unir").onclick = () => { $("panel-unir").classList.add("oculto"); $("menu-principal").classList.remove("oculto"); };

$("btn-confirmar-crear").onclick = async () => {
  const nombre = $("input-nombre").value.trim();
  if (!nombre) return alert("Escribí tu nombre");
  jugadoresSala = [];
  const codigo = await red.crearSala(nombre, avatarActual);
  $("pantalla-inicio").classList.add("oculto");
  $("pantalla-lobby").classList.remove("oculto");
  $("lbl-codigo").textContent = codigo;
};

$("btn-conectar").onclick = async () => {
  const nombre = $("input-nombre").value.trim();
  const codigo = $("input-codigo").value.trim();
  if (!nombre || codigo.length < 4) return alert("Completá tu nombre y código");
  const codigoOk = await red.unirseASala(nombre, avatarActual, codigo);
  $("pantalla-inicio").classList.add("oculto");
  $("pantalla-lobby").classList.remove("oculto");
  $("lbl-codigo").textContent = codigoOk;
};

$("btn-empezar").onclick = () => {
  partida = crearPartidaUno({ jugadoresLobby: jugadoresSala, acumularCartas });
  red.difundirInicioJuego();
  setTimeout(() => red.difundirEstadoPartida(partida), 150);
};


function renderizarLobby(estado) {
  $("titulo-jugadores-lobby").textContent = `Jugadores en sala (${estado.jugadores.length}/8)`;
  $("lista-jugadores-lobby").innerHTML = estado.jugadores
    .map((j) => `<li>${renderAvatar(j.avatar)}<span>${j.nombre}</span></li>`)
    .join("");

  if (red.soyHost()) {
    const listo = estado.jugadores.length >= 2;
    $("btn-empezar").classList.remove("oculto");
    $("btn-empezar").disabled = !listo;
    $("btn-empezar").textContent = listo ? "¡Repartir Cartas!" : "Esperando al menos 2 jugadores...";
  }
}
