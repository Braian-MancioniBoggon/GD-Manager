const elemento = (id) => document.getElementById(id);

const TEXTOS = {
  buscando: ["Buscando servidores…", ""],
  lista: ["¿A qué servidor querés conectarte?", ""],
  vacio: [
    "No se encontró ningún servidor",
    "Verificá que Stock Papel Server esté iniciado y que las dos PCs estén en la misma red. La búsqueda sigue en curso.",
  ],
  conectando: ["Conectando…", ""],
};

// Servidor nuevo cuyo código se está comparando.
let elegido = null;

function crearBoton(servidor, bloqueado) {
  const boton = document.createElement("button");
  const datos = document.createElement("span");
  const nombre = document.createElement("strong");
  const direccion = document.createElement("small");
  const etiqueta = document.createElement("span");

  // El nombre viene de otra PC: siempre como texto.
  nombre.textContent = servidor.nombre;
  direccion.textContent = servidor.ip;

  etiqueta.className = "etiqueta";
  etiqueta.textContent = !servidor.disponible
    ? "Hay que actualizarlo"
    : servidor.conectado
      ? "Conectado"
      : servidor.ultimo
      ? "Último usado"
      : servidor.conocido
        ? ""
        : "Nuevo";

  datos.append(nombre, direccion);

  boton.className = "servidor";
  boton.dataset.id = servidor.id;
  boton.disabled = bloqueado || !servidor.disponible;
  boton.append(datos, etiqueta);

  boton.addEventListener("click", () => {
    if (servidor.conocido) {
      window.selector.conectar(servidor.id);
    } else {
      mostrarCodigo(servidor);
    }
  });

  return boton;
}

function mostrarCodigo(servidor) {
  elegido = servidor;

  elemento("vista-lista").hidden = Boolean(servidor);
  elemento("vista-codigo").hidden = !servidor;

  if (servidor) {
    elemento("codigo-nombre").textContent = servidor.nombre;
    elemento("codigo").textContent = servidor.codigo;
    elemento("codigo-ip").textContent = `Dirección: ${servidor.ip}`;
    elemento("codigo-aviso").hidden = !servidor.repiteNombre;
    elemento("volver").focus();
  }
}

function mostrar({ fase, aviso, servidores }) {
  const [titulo, detalle] = TEXTOS[fase];
  const enfocado = document.activeElement?.dataset?.id;

  elemento("titulo").textContent =
    fase === "lista" && servidores.length === 1
      ? "Se encontró un servidor"
      : titulo;
  elemento("detalle").textContent = detalle;
  elemento("aviso").textContent = aviso;
  elemento("aviso").hidden = !aviso;
  elemento("reintentar").hidden = fase !== "lista" && fase !== "vacio";

  elemento("servidores").replaceChildren(
    ...servidores.map((servidor) => {
      const fila = document.createElement("li");
      fila.append(crearBoton(servidor, fase === "conectando"));
      return fila;
    })
  );

  // Si el servidor dejó de estar en la lista, no hay qué confirmar.
  if (
    elegido &&
    (fase === "conectando" ||
      !servidores.some(({ id }) => id === elegido.id))
  ) {
    mostrarCodigo(null);
  }

  // Con Enter se entra al primero, que es el último usado.
  if (fase === "lista" && !elegido) {
    const botones = [...document.querySelectorAll(".servidor:enabled")];

    (botones.find((boton) => boton.dataset.id === enfocado) || botones[0])
      ?.focus();
  }
}

elemento("reintentar").addEventListener("click", () =>
  window.selector.reintentar()
);

elemento("volver").addEventListener("click", () => mostrarCodigo(null));

elemento("confirmar").addEventListener("click", () =>
  window.selector.conectar(elegido.id, true)
);

window.selector.alCambiar(mostrar);
window.selector.obtenerEstado().then((estado) => estado && mostrar(estado));
