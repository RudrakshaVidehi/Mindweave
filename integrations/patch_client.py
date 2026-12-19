"""Add Orbit's explicit library links to a pinned, isolated OpenCompany build."""
from pathlib import Path
import sys

client = Path(sys.argv[1])
shell = client / "src/features/home/HomeShell.tsx"
source = shell.read_text(encoding="utf8")
point = "  const [scrolled, setScrolled] = useState(false);"
assert point in source
shell.write_text(source.replace(point, """  useLayoutEffect(() => {
    const openLibraryLink = () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const section = params.get('library');
      if (section !== 'connectors' && section !== 'plugins') return;
      useHomeStore.getState().openSettings(section);
      const id = params.get('item');
      if (id && section === 'connectors') openCredentials({providerId: id, intent: 'manage'});
      if (id && section === 'plugins') sessionStorage.setItem('orbit.reviewPlugin', id);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    openLibraryLink();
    window.addEventListener('hashchange', openLibraryLink);
    return () => window.removeEventListener('hashchange', openLibraryLink);
  }, [openCredentials]);
""" + point),encoding="utf8")
plugin = client / "src/features/home/settings/PluginsTab.tsx"
source = plugin.read_text(encoding="utf8")
point = "useState<Starter | null>(null)"
assert point in source
plugin.write_text(source.replace(point, "useState<Starter | null>(() => STARTERS.find(s => s.id === sessionStorage.getItem('orbit.reviewPlugin')) ?? null)").replace("  const discover = useMemo(", "  useEffect(() => { sessionStorage.removeItem('orbit.reviewPlugin'); }, []);\n  const discover = useMemo(").replace("import { useMemo, useState }","import { useEffect, useMemo, useState }"),encoding="utf8")
