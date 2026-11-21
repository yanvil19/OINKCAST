import { TextLink } from "../../components/TextLink";

/** A room that doesn't exist, or a private room I'm not in: both look the same (SECURITY.md section 4). */
export function RoomNotFound() {
  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">Room</p>
      <h1>Oink? Room not found</h1>
      <p className="text-ink-soft">
        This room doesn't exist, or it's private. Ask someone in the room for an invite link.
      </p>
      <TextLink to="/" className="inline-block">
        Back to the home page
      </TextLink>
    </section>
  );
}
