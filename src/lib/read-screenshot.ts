import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { normalizeRead, READ_POSITION_SCHEMA, type ReadPosition } from "./screenshot-import";

export const READER_MODEL = "claude-opus-5-5";

const PROMPT = `This is a screenshot of one position from a broker's trading platform (usually the "Szczegóły pozycji" / "Position details" window of XTB xStation; labels may be Polish or English).
Read the position's values into the JSON schema.
- Prices and volume: copy the digits exactly; ignore thousands separators (spaces) and treat a decimal comma as a dot.
- Times: use the date and time shown, without converting the time zone, as YYYY-MM-DDTHH:mm.
- Direction: Buy/Kupno = long, Sell/Sprzedaż = short.
- positionId: the position number ("ID Pozycji" / "Numer Pozycji" / "Nr pozycji" / "Position ID"), never the order id ("ID Zlecenia" / "Numer zlecenia" / "Order ID").
- profit: the net result in the account currency, i.e. "Zysk/strata" / "Zysk netto" / "Profit" (after rollover, swap and commission), not "Zysk brutto" / gross profit. For an open position, use the current result if shown.
- Use null for anything that is not visible. Do not guess.`;

export class ReaderError extends Error {}

/** Reads one position from a screenshot with Claude. Throws ReaderError with a message for the user. */
export async function readPositionScreenshot(image: Buffer, mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif"): Promise<ReadPosition> {
  // Credentials: ANTHROPIC_API_KEY (e.g. in .env.local) or a profile from `ant auth login`.
  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.create({
      model: READER_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: READ_POSITION_SCHEMA } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: image.toString("base64") } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new ReaderError("Klucz API Claude jest nieprawidłowy albo nie ma uprawnień. Sprawdź ANTHROPIC_API_KEY w .env.local.");
    if (e instanceof Anthropic.RateLimitError) throw new ReaderError("Za dużo zapytań do Claude. Spróbuj za chwilę.");
    if (e instanceof Anthropic.APIConnectionError) throw new ReaderError("Brak połączenia z Claude API. Sprawdź internet.");
    if (e instanceof Anthropic.APIError) throw new ReaderError(`Claude API zwróciło błąd ${e.status ?? ""}: ${e.message}`);
    if (e instanceof Error && /credential|api key|apiKey|authToken/i.test(e.message))
      throw new ReaderError("Brak klucza Claude API. Dodaj ANTHROPIC_API_KEY do pliku .env.local (instrukcja w README).");
    throw e;
  }
  if (response.stop_reason === "refusal") throw new ReaderError("Claude odmówił odczytu tego obrazu.");
  if (response.stop_reason === "max_tokens") throw new ReaderError("Odpowiedź Claude była niepełna. Spróbuj ponownie.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  try {
    return normalizeRead(JSON.parse(text));
  } catch {
    throw new ReaderError("Nie udało się odczytać odpowiedzi Claude. Spróbuj ponownie.");
  }
}
