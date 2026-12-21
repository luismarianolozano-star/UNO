export const COLORES_UNO = ["rojo", "azul", "verde", "amarillo"];

export function crearMazoUno() {
  const cartas = [];
  let uid = 1;

  const agregar = (color, tipo, valor, etiqueta) => {
    cartas.push({
      id: `u-${uid++}`,
      color,      // "rojo" | "azul" | "verde" | "amarillo" | "negro"
      tipo,       // "numero" | "saltea" | "reversa" | "mas2" | "comodin" | "mas4"
      valor,      // 0..9 o símbolo
      etiqueta    // Lo que se dibuja en la carta
    });
  };

  for (const color of COLORES_UNO) {
    // Un 0 por color
    agregar(color, "numero", 0, "0");

    // Dos cartas del 1 al 9 por color
    for (let n = 1; n <= 9; n++) {
      agregar(color, "numero", n, String(n));
      agregar(color, "numero", n, String(n));
    }

    // Dos especiales de cada tipo por color
    for (let k = 0; k < 2; k++) {
      agregar(color, "saltea", "🚫", "🚫");
      agregar(color, "reversa", "🔄", "🔄");
      agregar(color, "mas2", "+2", "+2");
    }
  }

  // Cuatro Comodines y cuatro +4
  for (let k = 0; k < 4; k++) {
    agregar("negro", "comodin", "🎨", "🎨");
    agregar("negro", "mas4", "+4", "+4");
  }

  // Mezcla Fisher-Yates
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }

  return cartas;
}
