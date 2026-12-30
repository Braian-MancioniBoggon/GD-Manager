// Solo el cliente de escritorio puede cambiar de servidor: el navegador
// siempre usa el que entregó la página. Un cliente anterior a esta
// función tampoco la ofrece.
export const puedeCambiarServidor = () =>
  typeof window.stockPapel?.cambiarServidor === "function";
