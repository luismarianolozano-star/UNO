import { crearMazoUno, COLORES_UNO } from "./mazoUno.js";

function calcularPuntosManoUno(cartas) {
  return cartas.reduce((acc, c) => {
    if (c.tipo === "numero") return acc + Number(c.valor);
    if (c.tipo === "comodin" || c.tipo === "mas4") return acc + 50;
    return acc + 20;
  }, 0);
}

export function crearPartidaUno({ jugadoresLobby, puntosMeta = 500, acumularCartas = true }) {
  const estado = {
    puntosMeta,
    acumularCartas,
    rondaActual: 0,
    jugadores: jugadoresLobby.map((j) => ({
      id: j.id,
      nombre: j.nombre,
      avatar: j.avatar,
      puntos: 0,
      dijoUno: false
    })),
    turnoActual: 0,
    sentido: 1,
    mazo: Array.of(),
    pozo: Array.of(),
    colorActivo: "rojo",
    manosPrivadas: new Map(),
    esperandoColorDe: null,
    yaRoboEnEsteTurno: false,
    penalizacionAcumulada: 0,   // Cantidad de cartas acumuladas (+2, +4, +6...)
    tipoPenalizacion: null,     // "mas2" | "mas4" | null
    ultimoAviso: "",
    fraseVoz: "",
    resumenRonda: null,
    ganadorPartida: null
  };

  function siguienteIndice(pasos = 1) {
    const total = estado.jugadores.length;
    return (estado.turnoActual + pasos * estado.sentido + total * 10) % total;
  }

  function robarCartasPara(playerId, cantidad) {
    const mano = estado.manosPrivadas.get(playerId);
    if (!mano) return;
    for (let i = 0; i < cantidad; i++) {
      if (estado.mazo.length === 0) {
        const tope = estado.pozo.pop();
        estado.mazo = estado.pozo
          .map((c) => (c.tipo === "comodin" || c.tipo === "mas4" ? { ...c, color: "negro" } : c))
          .sort(() => Math.random() - 0.5);
        estado.pozo = [tope];
      }
      if (estado.mazo.length > 0) {
        mano.push(estado.mazo.pop());
      }
    }
    const jug = estado.jugadores.find((j) => j.id === playerId);
    if (jug && mano.length > 1) jug.dijoUno = false;
  }

  function iniciarNuevaRonda() {
    estado.rondaActual += 1;
    estado.mazo = crearMazoUno();
    estado.pozo = Array.of();
    estado.manosPrivadas.clear();
    estado.turnoActual = (estado.rondaActual - 1) % estado.jugadores.length;
    estado.sentido = 1;
    estado.esperandoColorDe = null;
    estado.yaRoboEnEsteTurno = false;
    estado.penalizacionAcumulada = 0;
    estado.tipoPenalizacion = null;
    estado.resumenRonda = null;

    estado.jugadores.forEach((j) => {
      j.dijoUno = false;
      estado.manosPrivadas.set(j.id, estado.mazo.splice(0, 7));
    });

    let idxInicial = estado.mazo.findIndex((c) => c.tipo === "numero");
    if (idxInicial === -1) idxInicial = 0;
    const [primera] = estado.mazo.splice(idxInicial, 1);
    estado.pozo.push(primera);
    estado.colorActivo = primera.color;

    const jug = estado.jugadores[estado.turnoActual];
    estado.ultimoAviso = "Ronda " + estado.rondaActual + " • Color " + estado.colorActivo.toUpperCase() + " • Turno de " + jug.nombre;
    estado.fraseVoz = "Ronda " + estado.rondaActual + ". Turno de " + jug.nombre;
  }

  function esCartaJugable(carta) {
    // Si hay un +2 o +4 acumulado pendiente de responder
    if (estado.penalizacionAcumulada > 0) {
      return carta.tipo === estado.tipoPenalizacion;
    }

    const tope = estado.pozo[estado.pozo.length - 1];
    if (!tope) return true;
    if (carta.color === "negro") return true;
    if (carta.color === estado.colorActivo) return true;
    if (carta.tipo === "numero" && tope.tipo === "numero" && carta.valor === tope.valor) return true;
    if (carta.tipo !== "numero" && carta.tipo === tope.tipo) return true;
    return false;
  }

  function cerrarRondaYSumar(jugGanadorRonda) {
    let puntosGanados = 0;
    estado.jugadores.forEach((j) => {
      if (j.id !== jugGanadorRonda.id) {
        puntosGanados += calcularPuntosManoUno(estado.manosPrivadas.get(j.id) || Array.of());
      }
    });

    jugGanadorRonda.puntos += puntosGanados;

    if (jugGanadorRonda.puntos >= estado.puntosMeta) {
      estado.ganadorPartida = jugGanadorRonda;
      estado.ultimoAviso = "🏆 ¡" + jugGanadorRonda.nombre.toUpperCase() + " GANÓ CON " + jugGanadorRonda.puntos + " PTS!";
      estado.fraseVoz = "¡Partida terminada! Ganó " + jugGanadorRonda.nombre + " con " + jugGanadorRonda.puntos + " puntos";
    } else {
      estado.resumenRonda = {
        ganadorRonda: jugGanadorRonda.nombre,
        puntosGanados,
        totalAcumulado: jugGanadorRonda.puntos
      };
      estado.ultimoAviso = "🎉 ¡" + jugGanadorRonda.nombre + " ganó la ronda (+" + puntosGanados + " pts)!";
      estado.fraseVoz = "Ronda para " + jugGanadorRonda.nombre + ". Suma " + puntosGanados + " puntos";
    }
  }

  function aplicarEfectoCarta(carta, jugCantor) {
    const manoRestante = estado.manosPrivadas.get(jugCantor.id);
    let avisoPenalizacion = "";
    if (manoRestante.length === 1 && !jugCantor.dijoUno) {
      robarCartasPara(jugCantor.id, 2);
      avisoPenalizacion = " (¡Olvidó cantar UNO! +2 cartas)";
      estado.fraseVoz = jugCantor.nombre + " no gritó UNO y roba dos cartas";
    }

    if (manoRestante.length === 0) {
      if (carta.tipo === "mas2") robarCartasPara(estado.jugadores[siguienteIndice(1)].id, estado.penalizacionAcumulada + 2);
      if (carta.tipo === "mas4") robarCartasPara(estado.jugadores[siguienteIndice(1)].id, estado.penalizacionAcumulada + 4);
      cerrarRondaYSumar(jugCantor);
      return;
    }

    if (carta.color === "negro") {
      estado.esperandoColorDe = jugCantor.id;
      estado.ultimoAviso = jugCantor.nombre + " tiró " + carta.etiqueta + ". Eligiendo color..." + avisoPenalizacion;
      return;
    }

    estado.colorActivo = carta.color;
    resolverAvanceTurno(carta, jugCantor, avisoPenalizacion);
  }

  function resolverAvanceTurno(carta, jugCantor, extraTexto = "") {
    estado.yaRoboEnEsteTurno = false;

    if (carta.tipo === "reversa") {
      if (estado.jugadores.length === 2) {
        estado.ultimoAviso = "🔄 ¡Reversa! Vuelve a jugar " + jugCantor.nombre + extraTexto;
        if (!extraTexto) estado.fraseVoz = "Cambio de sentido. Vuelve a jugar " + jugCantor.nombre;
        return;
      }
      estado.sentido *= -1;
      estado.turnoActual = siguienteIndice(1);
      const sig = estado.jugadores[estado.turnoActual];
      estado.ultimoAviso = "🔄 ¡Cambio de sentido! Turno de " + sig.nombre + extraTexto;
      if (!extraTexto) estado.fraseVoz = "Cambio de sentido. Turno de " + sig.nombre;
      return;
    }

    if (carta.tipo === "saltea") {
      const saltado = estado.jugadores[siguienteIndice(1)];
      estado.turnoActual = siguienteIndice(2);
      const sig = estado.jugadores[estado.turnoActual];
      estado.ultimoAviso = "🚫 Saltó a " + saltado.nombre + ". Turno de " + sig.nombre + extraTexto;
      if (!extraTexto) estado.fraseVoz = "Saltea turno a " + saltado.nombre + ". Juega " + sig.nombre;
      return;
    }

    if (carta.tipo === "mas2") {
      if (estado.acumularCartas) {
        estado.penalizacionAcumulada += 2;
        estado.tipoPenalizacion = "mas2";
        estado.turnoActual = siguienteIndice(1);
        const sig = estado.jugadores[estado.turnoActual];
        estado.ultimoAviso = "💥 ¡+" + estado.penalizacionAcumulada + " acumulado! " + sig.nombre + " puede responder con +2 o robar" + extraTexto;
        if (!extraTexto) estado.fraseVoz = "Más " + estado.penalizacionAcumulada + " acumulado para " + sig.nombre;
        return;
      }
      const victima = estado.jugadores[siguienteIndice(1)];
      robarCartasPara(victima.id, 2);
      estado.turnoActual = siguienteIndice(2);
      const sig = estado.jugadores[estado.turnoActual];
      estado.ultimoAviso = "💥 ¡+2 para " + victima.nombre + "! Turno de " + sig.nombre + extraTexto;
      if (!extraTexto) estado.fraseVoz = "Toma dos para " + victima.nombre + ". Turno de " + sig.nombre;
      return;
    }

    if (carta.tipo === "mas4") {
      if (estado.acumularCartas) {
        estado.penalizacionAcumulada += 4;
        estado.tipoPenalizacion = "mas4";
        estado.turnoActual = siguienteIndice(1);
        const sig = estado.jugadores[estado.turnoActual];
        estado.ultimoAviso = "🔥 ¡+" + estado.penalizacionAcumulada + " acumulado (Color " + estado.colorActivo.toUpperCase() + ")! " + sig.nombre + " puede tirar +4 o robar" + extraTexto;
        if (!extraTexto) estado.fraseVoz = "Color " + estado.colorActivo + " y más " + estado.penalizacionAcumulada + " acumulado para " + sig.nombre;
        return;
      }
      const victima = estado.jugadores[siguienteIndice(1)];
      robarCartasPara(victima.id, 4);
      estado.turnoActual = siguienteIndice(2);
      const sig = estado.jugadores[estado.turnoActual];
      estado.ultimoAviso = "🔥 ¡+4 y color " + estado.colorActivo.toUpperCase() + "! " + victima.nombre + " roba 4. Juega " + sig.nombre + extraTexto;
      if (!extraTexto) estado.fraseVoz = "Color " + estado.colorActivo + " y toma cuatro para " + victima.nombre;
      return;
    }

    estado.turnoActual = siguienteIndice(1);
    const sig = estado.jugadores[estado.turnoActual];
    estado.ultimoAviso = "Color " + estado.colorActivo.toUpperCase() + ". Turno de " + sig.nombre + extraTexto;
    if (!extraTexto && carta.tipo === "comodin") {
      estado.fraseVoz = "Color " + estado.colorActivo + ". Turno de " + sig.nombre;
    } else if (!extraTexto) {
      estado.fraseVoz = "";
    }
  }

  function procesarAccion(playerId, accion) {
    const jug = estado.jugadores.find((j) => j.id === playerId);
    if (!jug) return false;

    if (accion.tipo === "SIGUIENTE_RONDA") {
      if (!estado.resumenRonda) return false;
      iniciarNuevaRonda();
      return true;
    }

    if (accion.tipo === "REVANCHA") {
      estado.rondaActual = 0;
      estado.jugadores.forEach((j) => (j.puntos = 0));
      estado.ganadorPartida = null;
      iniciarNuevaRonda();
      return true;
    }

    if (accion.tipo === "CANTAR_UNO") {
const mano = estado.manosPrivadas.get(playerId) || Array.of();
if (mano.length <= 2 && !jug.dijoUno) {
jug.dijoUno = true;
estado.ultimoAviso = "📣 ¡" + jug.nombre.toUpperCase() + " GRITÓ UNO!";
estado.fraseVoz = "¡UNO! Gritó " + jug.nombre;
return true;
}
return false;
}
if (estado.resumenRonda || estado.ganadorPartida) return false;
const jugTurno = estado.jugadores[estado.turnoActual];
if (!jugTurno || jugTurno.id !== playerId) return false;
if (accion.tipo === "ELEGIR_COLOR") {
if (estado.esperandoColorDe !== playerId) return false;
if (!COLORES_UNO.includes(accion.color)) return false;
estado.esperandoColorDe = null;
estado.colorActivo = accion.color;
const tope = estado.pozo[estado.pozo.length - 1];
resolverAvanceTurno(tope, jug);
return true;
}
if (estado.esperandoColorDe) return false;
if (accion.tipo === "TIRAR_CARTA") {
const mano = estado.manosPrivadas.get(playerId);
const idx = mano.findIndex((c) => c.id === accion.cartaId);
if (idx === -1) return false;
const carta = mano[idx];
if (!esCartaJugable(carta)) return false;
mano.splice(idx, 1);
estado.pozo.push(carta);
aplicarEfectoCarta(carta, jug);
return true;
}
if (accion.tipo === "ROBAR_MAZO") {
// Si había un castigo acumulado (+2, +4, +6...), roba todo junto y pierde el turno
if (estado.penalizacionAcumulada > 0) {
const cant = estado.penalizacionAcumulada;
robarCartasPara(playerId, cant);
estado.penalizacionAcumulada = 0;
estado.tipoPenalizacion = null;
estado.yaRoboEnEsteTurno = false;
estado.turnoActual = siguienteIndice(1);
const sig = estado.jugadores[estado.turnoActual];
estado.ultimoAviso = "💥 " + jug.nombre + " se comió +" + cant + " cartas. Turno de " + sig.nombre;
estado.fraseVoz = jug.nombre + " roba " + cant + " cartas. Turno de " + sig.nombre;
return true;
}
if (estado.yaRoboEnEsteTurno) return false;
robarCartasPara(playerId, 1);
estado.yaRoboEnEsteTurno = true;
estado.ultimoAviso = jug.nombre + " robó una carta. Puede tirarla o pasar turno";
estado.fraseVoz = "";
return true;
}
if (accion.tipo === "PASAR_TURNO") {
if (!estado.yaRoboEnEsteTurno) return false;
estado.yaRoboEnEsteTurno = false;
estado.turnoActual = siguienteIndice(1);
const sig = estado.jugadores[estado.turnoActual];
estado.ultimoAviso = jug.nombre + " pasó turno. Juega " + sig.nombre;
estado.fraseVoz = "";
return true;
}
return false;
}
function obtenerEstadoParaJugador(playerId) {
const misCartas = estado.manosPrivadas.get(playerId) || Array.of();
const jugTurno = estado.jugadores[estado.turnoActual];
const esSuTurno = jugTurno?.id === playerId && !estado.esperandoColorDe && !estado.resumenRonda;
return {
puntosMeta: estado.puntosMeta,
rondaActual: estado.rondaActual,
jugadores: estado.jugadores.map((j) => ({
id: j.id,
nombre: j.nombre,
avatar: j.avatar,
puntos: j.puntos,
cantidadCartas: (estado.manosPrivadas.get(j.id) || Array.of()).length,
dijoUno: j.dijoUno
})),
turnoId: jugTurno?.id,
sentido: estado.sentido,
colorActivo: estado.colorActivo,
topePozo: estado.pozo[estado.pozo.length - 1] || null,
quedanMazo: estado.mazo.length,
misCartas: misCartas.map((c) => ({ ...c, jugable: esSuTurno && esCartaJugable(c) })),
puedeRobar: esSuTurno && (!estado.yaRoboEnEsteTurno || estado.penalizacionAcumulada > 0),
puedePasar: esSuTurno && estado.yaRoboEnEsteTurno && estado.penalizacionAcumulada === 0,
penalizacionAcumulada: estado.penalizacionAcumulada,
deboElegirColor: estado.esperandoColorDe === playerId,
ultimoAviso: estado.ultimoAviso,
fraseVoz: estado.fraseVoz ? estado.fraseVoz + " #" + Date.now() : "",
resumenRonda: estado.resumenRonda,
ganadorPartida: estado.ganadorPartida
};
}
iniciarNuevaRonda();
return {
procesarAccion,
obtenerEstadoParaJugador
};
}