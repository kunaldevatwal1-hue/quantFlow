const express = require("express")

const app = express()

app.use(express.json());
app.use(require("./routes/stock.routes"));

app.get("/health", (req, res) => {
    // Return HTTP status 200
    // Return a JSON object
});
module.exports  = app;