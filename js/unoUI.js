import { sonidos } from "./sonidos.js";

export function crearUnoUI({ onAccion }) {
  const $ = (id) => document.getElementById(id);

  let ultimaFrase = "";
  let ultimoTurno = null;

  if ($("btn-voz")) {
    $("btn-voz").onclick = () => {
      const mudo = sonidos.alternarSilencio();
      $("btn-voz").textContent = mudo ? "🔇 Mudo" : "🔊 Voz";
    };
  }

  if ($("btn-gritar-uno")) {
    $("btn-gritar-uno").onclick = () => {
      sonidos.canto();
      onAccion({ tipo: "CANTAR_UNO" });
    };
  }

  if ($("btn-pasar-turno")) {
    $("btn-pasar-turno").onclick = () => {
      sonidos.seleccionar();
      onAccion({ tipo: "PASAR_TURNO" });
    };
  }

  if ($("btn-siguiente-ronda-uno")) {
    $("btn-siguiente-ronda-uno").onclick = () => {
      sonidos.seleccionar();
      onAccion({ tipo: "SIGUIENTE_RONDA" });
    };
  }

  if ($("btn-revancha")) {
    $("btn-revancha").onclick = () => onAccion({ tipo: "REVANCHA" });
  }

  document.querySelectorAll(".btn-elegir-color").forEach((btn) => {
    btn.onclick = () => {
      sonidos.seleccionar();
      onAccion({ tipo: "ELEGIR_COLOR", color: btn.dataset.color });
    };
  });

  function dibujarCartaUnoHTML(carta, { jugable = false, enPozo = false } = {}) {
    const claseEstado = enPozo ? "" : jugable ? "jugable" : "no-jugable";
    return `
      <div class="carta-uno ${carta.color} ${claseEstado}" data-id="${carta.id}">
        <span class="uno-esquina">${carta.etiqueta}</span>
        <div class="uno-ovalo">${carta.etiqueta}</div>
        <span class="uno-esquina inf">${carta.etiqueta}</span>
      </div>
    `;
  }

  function renderizar(estado, miId, soyHost) {
    if (!estado) return;
    const esMiTurno = estado.turnoId === miId && !estado.deboElegirColor;

    if (esMiTurno && ultimoTurno !== miId) sonidos.tuTurno();
    ultimoTurno = estado.turnoId;

    if (estado.fraseVoz && estado.fraseVoz !== ultimaFrase) {
      ultimaFrase = estado.fraseVoz;
      sonidos.hablar(estado.fraseVoz);
    }

    // 1. Barra superior con cartas y puntos
    if ($("barra-rivales-uno")) {
      $("barra-rivales-uno").innerHTML = estado.jugadores
        .map((j) => `
          <div class="chip-jugador-uno ${j.id === estado.turnoId ? "turno" : ""} ${j.cantidadCartas === 1 ? "en-uno" : ""}">
            <span>${j.id === miId ? "Vos" : j.nombre}</span>
            <span class="cant">🃏${j.cantidadCartas}</span>
            <span style="color:#fde047; font-weight:800;">⭐${j.puntos || 0}</span>
          </div>
        `)
        .join("");
    }

    // 2. Sentido, Color vigente y Aviso
    if ($("lbl-sentido")) $("lbl-sentido").textContent = estado.sentido === 1 ? "Sentido: ↻" : "Sentido: ↺";
    if ($("badge-color-activo")) {
      $("badge-color-activo").className = `badge-color ${estado.colorActivo}`;
      $("badge-color-activo").textContent = `COLOR: ${estado.colorActivo.toUpperCase()}`;
    }
    if ($("aviso-uno")) $("aviso-uno").textContent = estado.ultimoAviso;
    if ($("lbl-quedan-uno")) $("lbl-quedan-uno").textContent = estado.quedanMazo;

    // 3. Mazo, Pozo y Pasar Turno
    const mazoCaja = $("btn-robar-mazo");
    if (mazoCaja) {
      mazoCaja.classList.toggle("robable", Boolean(estado.puedeRobar));
      mazoCaja.onclick = () => {
        if (!estado.puedeRobar) return;
        sonidos.tirarCarta();
        onAccion({ tipo: "ROBAR_MAZO" });
      };
    }

    const lblMazo = mazoCaja.querySelector(".texto-pila");
      if (lblMazo) {
        lblMazo.textContent = estado.penalizacionAcumulada > 0 && estado.puedeRobar
          ? "💥 ROBAR +" + estado.penalizacionAcumulada + " CARTAS"
          : "Robar carta";
      }

    if ($("btn-pasar-turno")) {
      $("btn-pasar-turno").classList.toggle("oculto", !estado.puedePasar);
    }

    if ($("contenedor-pozo-uno")) {
      $("contenedor-pozo-uno").innerHTML = estado.topePozo
        ? dibujarCartaUnoHTML(estado.topePozo, { enPozo: true })
        : "";
    }

    // 4. Botón "¡UNO!"
    const yo = estado.jugadores.find((j) => j.id === miId);
    if ($("btn-gritar-uno")) {
      const necesitoCantar = estado.misCartas.length <= 2 && yo && !yo.dijoUno;
      $("btn-gritar-uno").classList.toggle("urgente", Boolean(necesitoCantar));
    }

    // 5. Mis cartas en mano
    const contMano = $("mis-cartas-uno");
    if (contMano) {
      contMano.innerHTML = (estado.misCartas || Array.of())
        .map((c) => dibujarCartaUnoHTML(c, { jugable: c.jugable }))
        .join("");

      contMano.querySelectorAll(".carta-uno.jugable").forEach((el) => {
        el.onclick = () => {
          sonidos.tirarCarta();
          onAccion({ tipo: "TIRAR_CARTA", cartaId: el.dataset.id });
        };
      });
    }

    // 6. Modal elegir color
    if ($("modal-color")) {
      $("modal-color").classList.toggle("oculto", !estado.deboElegirColor);
    }

    // 7. Modal Fin de Ronda
    if ($("modal-ronda-uno")) {
      if (estado.resumenRonda) {
        $("modal-ronda-uno").classList.remove("oculto");
        $("titulo-ronda-uno").textContent = `🎉 ¡${estado.resumenRonda.ganadorRonda} ganó la Ronda ${estado.rondaActual}!`;
        $("subtitulo-ronda-uno").textContent = `Sumó +${estado.resumenRonda.puntosGanados} pts (Total: ${estado.resumenRonda.totalAcumulado} / ${estado.puntosMeta})`;

        const rankingHTML = [...estado.jugadores]
          .sort((a, b) => (b.puntos || 0) - (a.puntos || 0))
          .map((j) => `<div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.1);"><span>${j.nombre}</span><strong>${j.puntos || 0} / ${estado.puntosMeta} pts</strong></div>`)
          .join("");

        $("tabla-puntos-uno").innerHTML = rankingHTML;
        $("btn-siguiente-ronda-uno").classList.toggle("oculto", !soyHost);
        $("lbl-espera-ronda-uno").classList.toggle("oculto", soyHost);
      } else {
        $("modal-ronda-uno").classList.add("oculto");
      }
    }

    // 8. Modal Victoria
    const ganador = estado.ganadorPartida || estado.ganador;
    if ($("modal-victoria")) {
      if (ganador) {
        sonidos.victoria();
        $("modal-victoria").classList.remove("oculto");
        $("titulo-victoria").textContent = `🏆 ¡GANÓ ${ganador.nombre.toUpperCase()}!`;
        if ($("detalle-victoria")) {
          $("detalle-victoria").textContent = `Llegó a ${ganador.puntos || 0} puntos (Meta: ${estado.puntosMeta || 500})`;
        }
        $("btn-revancha").classList.toggle("oculto", !soyHost);
      } else {
        $("modal-victoria").classList.add("oculto");
      }
    }
  }

  return { renderizar };
}
