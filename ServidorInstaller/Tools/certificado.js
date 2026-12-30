const crypto = require("crypto");
const net = require("net");
const os = require("os");

// Certificado propio del servidor (X.509 v3, autofirmado). Node puede
// leerlos pero no crearlos, así que se arma en su formato binario (DER).

const der = (tipo, ...partes) => {
  const contenido = Buffer.concat(partes);
  const largo = [];

  if (contenido.length < 128) {
    largo.push(contenido.length);
  } else {
    for (let n = contenido.length; n > 0; n >>= 8) {
      largo.unshift(n & 255);
    }

    largo.unshift(128 | largo.length);
  }

  return Buffer.concat([Buffer.from([tipo, ...largo]), contenido]);
};

const secuencia = (...partes) => der(0x30, ...partes);

const oid = (texto) => {
  const [a, b, ...resto] = texto.split(".").map(Number);
  const bytes = [a * 40 + b];

  for (const numero of resto) {
    const grupo = [numero & 127];

    for (let n = Math.floor(numero / 128); n > 0; n = Math.floor(n / 128)) {
      grupo.unshift((n & 127) | 128);
    }

    bytes.push(...grupo);
  }

  return der(0x06, Buffer.from(bytes));
};

const fecha = (valor) =>
  der(
    0x17,
    Buffer.from(
      valor.toISOString().replace(/[-:T]|\.\d+/g, "").slice(2)
    )
  );

const extension = (id, valor) =>
  secuencia(oid(id), der(0x04, valor));

function crearCertificado({ anios = 20 } = {}) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });

  const nombre = secuencia(
    der(0x31, secuencia(oid("2.5.4.3"), der(0x0c, Buffer.from("Stock Papel Server"))))
  );

  const direcciones = Object.values(os.networkInterfaces())
    .flat()
    .filter(({ family, internal }) => family === "IPv4" && !internal)
    .map(({ address }) => address);

  const nombres = [
    ...["localhost", os.hostname()].map((dns) => der(0x82, Buffer.from(dns))),
    ...["127.0.0.1", ...direcciones]
      .filter(net.isIPv4)
      .map((ip) => der(0x87, Buffer.from(ip.split(".").map(Number)))),
  ];

  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const hasta = new Date(desde);
  hasta.setFullYear(hasta.getFullYear() + anios);

  const serie = crypto.randomBytes(16);
  serie[0] = (serie[0] & 0x7f) | 0x40;

  const algoritmo = secuencia(oid("1.2.840.10045.4.3.2"));

  const datos = secuencia(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, serie),
    algoritmo,
    nombre,
    secuencia(fecha(desde), fecha(hasta)),
    nombre,
    publicKey.export({ type: "spki", format: "der" }),
    der(
      0xa3,
      secuencia(
        extension("2.5.29.19", secuencia()),
        extension("2.5.29.15", der(0x03, Buffer.from([7, 0x80]))),
        extension("2.5.29.37", secuencia(oid("1.3.6.1.5.5.7.3.1"))),
        extension("2.5.29.17", secuencia(...nombres))
      )
    )
  );

  const certificado = secuencia(
    datos,
    algoritmo,
    der(0x03, Buffer.from([0]), crypto.sign("sha256", datos, privateKey))
  );

  return {
    clave: privateKey.export({ type: "pkcs8", format: "pem" }),
    certificado: new crypto.X509Certificate(certificado).toString(),
  };
}

module.exports = { crearCertificado };
