const mongoose = require("mongoose");

// Não devolver o campo interno __v nas respostas da API.
mongoose.set("toJSON", { versionKey: false });

async function ligarBaseDados() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI não está definido. Copia o .env.example para .env.");
  }

  await mongoose.connect(uri);
  console.log(`MongoDB ligado: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = ligarBaseDados;
