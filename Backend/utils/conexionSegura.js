const { X509Certificate } = require("crypto");
const fs = require("fs");
const http = require("http");

// Stock Papel Server indica dónde están la clave y el certificado.
// En desarrollo no se definen, y la API funciona sin cifrar.
function leerConexionSegura() {
  const { TLS_CLAVE, TLS_CERTIFICADO, PUERTO_SEGURO } = process.env;

  if (!TLS_CLAVE && !TLS_CERTIFICADO) {
    return null;
  }

  const cert = fs.readFileSync(TLS_CERTIFICADO, "utf8");

  return {
    key: fs.readFileSync(TLS_CLAVE, "utf8"),
    cert,
    minVersion: "TLSv1.2",
    puerto: Number(PUERTO_SEGURO) || 5443,
    huella: new X509Certificate(cert).fingerprint256.replaceAll(":", ""),
  };
}

// Atiende la dirección anterior, sin cifrar. No recibe ni entrega datos:
// solo indica la dirección nueva.
function crearServidorDeAviso(puertoSeguro) {
  return http.createServer((req, res) => {
    if (req.url.startsWith("/api")) {
      res.writeHead(426, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          mensaje:
            "Este servidor solo acepta conexiones cifradas. Actualizá Stock Papel en esta PC.",
        })
      );
      return;
    }

    const equipo =
      /^[a-z0-9.-]+/i.exec(req.headers.host || "")?.[0] || "localhost";
    const direccion = `https://${equipo}:${puertoSeguro}/`;

    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(`<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Stock Papel</title></head>
<body style="font-family:sans-serif;max-width:560px;margin:80px auto;line-height:1.6">
<h1>Stock Papel cambió de dirección</h1>
<p>Ahora la conexión está cifrada.</p>
<p><b>Programa de escritorio:</b> instalá la versión nueva en esta PC.</p>
<p><b>Navegador:</b> entrá a <a href="${direccion}">${direccion}</a></p>
</body>
</html>`);
  });
}

module.exports = { leerConexionSegura, crearServidorDeAviso };
