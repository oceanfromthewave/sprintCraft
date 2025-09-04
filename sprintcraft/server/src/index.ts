import "dotenv/config";
import { env } from "./env";
import { app } from "./app";

const port = Number(env.PORT ?? 4000);
app.listen(port, () => {
console.log(`API listening on http://localhost:${port}`);
});