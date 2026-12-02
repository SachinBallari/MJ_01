// Load env files for CLI scripts the way Next.js does: .env.local wins over .env.
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
