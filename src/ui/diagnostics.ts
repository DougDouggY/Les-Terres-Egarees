type Entry = { time: string; event: string; revision?: number };
const entries: Entry[] = [];
const MAX_ENTRIES = 80;

export function traceDiagnostic(event: string, revision?: number) {
  entries.push({ time: new Date().toISOString(), event, revision });
  if (entries.length > MAX_ENTRIES) entries.shift();
}

function errorType(error: unknown) {
  if (error instanceof TypeError) return "TypeError";
  if (error instanceof RangeError) return "RangeError";
  if (error instanceof SyntaxError) return "SyntaxError";
  if (error instanceof ReferenceError) return "ReferenceError";
  return "Erreur";
}

export function installDiagnostics() {
  window.addEventListener(
    "error",
    (e) => {
      traceDiagnostic(
        e instanceof ErrorEvent
          ? `JavaScript : ${errorType(e.error)} (ligne ${e.lineno}:${e.colno})`
          : "Réseau : échec du chargement d’une ressource",
      );
    },
    true,
  );
  window.addEventListener("unhandledrejection", (e) => {
    traceDiagnostic(`JavaScript : promesse rejetée (${errorType(e.reason)})`);
  });
  window.addEventListener("offline", () =>
    traceDiagnostic("Réseau : navigateur hors ligne"),
  );
  window.addEventListener("online", () =>
    traceDiagnostic("Réseau : navigateur en ligne"),
  );
}

export function exportDiagnostic(details: Record<string, unknown>) {
  const blob = new Blob(
    [
      JSON.stringify(
        { ...details, events: entries },
        (key, value) =>
          /token|secret|password|credential|authorization|recoveryseat|member$/i.test(
            key,
          )
            ? undefined
            : value,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `les-terres-egarees-diagnostic-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
