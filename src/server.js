require("dotenv").config();
const path = require("path");
const express = require("express");
const session = require("express-session");
const authRoutes = require("./routes/auth");
const temasRoutes = require("./routes/temas");
const exigirLogin = require("./middlewares/auth");
const anotacoesRoutes = require("./routes/anotacoes");
const mapaRoutes = require("./routes/mapa");

const app = express();
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 2 },
  }),
);
app.use((req, res, next) => {
  res.locals.usuario = req.session.usuario || null;
  next();
});

app.use(authRoutes);
app.use("/temas", exigirLogin, temasRoutes);
app.use("/anotacoes", exigirLogin, anotacoesRoutes);
app.use("/mapa", exigirLogin, mapaRoutes);
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  res.render("inicio", { usuario: req.session.usuario });
});

app.listen(process.env.PORT, () => {
  console.log(`http://localhost:${process.env.PORT}`);
});
