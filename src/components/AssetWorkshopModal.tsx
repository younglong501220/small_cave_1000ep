import { useEffect, useState } from 'react';
import { RotateCcw, Search, Upload, X } from 'lucide-react';
import type { AssetSlotConfig, AssetSlotKey, MintCatalogItem } from '../game/data';

interface AssetWorkshopModalProps {
  open: boolean;
  slots: Record<AssetSlotKey, AssetSlotConfig>;
  onClose: () => void;
  onOverrideSlot: (slotKey: AssetSlotKey, url: string, label: string) => void;
  onResetSlot: (slotKey: AssetSlotKey) => void;
}

export function AssetWorkshopModal({
  open,
  slots,
  onClose,
  onOverrideSlot,
  onResetSlot,
}: AssetWorkshopModalProps) {
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<MintCatalogItem[] | null>(null);
  const [catalogStatus, setCatalogStatus] = useState('尚未載入線上目錄（已內建手作複合 3D 模型並嘗試自動同步 CC0 GLB）。');
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [targetSlot, setTargetSlot] = useState<AssetSlotKey>('player');

  useEffect(() => {
    if (open) {
      const next: Record<string, string> = {};
      (Object.entries(slots) as Array<[AssetSlotKey, AssetSlotConfig]>).forEach(([k, v]) => {
        next[k] = v.url;
      });
      setUrlDrafts(next);
    }
  }, [open, slots]);

  if (!open) return null;

  const handleFetchCatalog = async () => {
    setLoadingCatalog(true);
    setCatalogStatus('正在抓取 Mint.gg 公開 CC0 目錄…');
    try {
      const res = await fetch('https://cdn.jsdelivr.net/gh/mintdotgg/free-3d-models@main/catalog.json');
      if (!res.ok) throw new Error('HTTP error');
      const data = await res.json();
      const list: MintCatalogItem[] = Array.isArray(data)
        ? data
        : Array.isArray(data.models)
          ? data.models
          : Array.isArray(data.items)
            ? data.items
            : Object.values(data);
      setCatalog(list);
      setCatalogStatus(`目錄載入完成，共 ${list.length.toLocaleString()} 筆 CC0 模型。`);
    } catch {
      setCatalogStatus('目前無法連線至 Mint.gg 線上目錄，請使用內建手作模型、貼上 GLB 網址或上傳本地 .glb 檔。');
    } finally {
      setLoadingCatalog(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const matches = (catalog ?? [])
    .filter((item) => {
      const hay = `${item.name ?? item.title ?? ''} ${(item.tags ?? []).join(' ')} ${item.category ?? ''}`.toLowerCase();
      return !q || hay.includes(q);
    })
    .slice(0, 20);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4 md:p-6">
      <div className="ink-scrollbar max-h-[90vh] w-full max-w-[1080px] overflow-y-auto rounded-xl border border-[#9c7b45] bg-[#1a130e] p-5 shadow-2xl md:p-7">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#c9a96e]/25 pb-3.5">
          <div>
            <h2 className="text-xl font-semibold tracking-widest text-[#f0d6a2]">
              CC0 / Mint.gg 寫實 3D 模型替換工坊
            </h2>
            <p className="mt-1 text-xs text-[#c7baa3]">
              支援自動邊界盒歸一化接地與碰撞半徑貼合 · 亦可一鍵還原內建晚唐手作模型
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9a96e]/50 bg-[#2a2016] px-3.5 py-2 text-xs text-[#ebd8b4] transition-colors hover:bg-[#3f3020]"
          >
            <X className="h-3.5 w-3.5" />
            返回遊戲 (Esc)
          </button>
        </div>

        <h3 className="mb-3 text-sm font-semibold tracking-wider text-[#d9ba82]">
          1. 場上角色、動物與建築模型對應表
        </h3>
        <div className="space-y-2">
          {(Object.entries(slots) as Array<[AssetSlotKey, AssetSlotConfig]>).map(([key, slot]) => (
            <div
              key={key}
              className="grid grid-cols-1 items-center gap-2.5 rounded-lg border border-[#c9a96e]/22 bg-[#231a13] p-3 md:grid-cols-[180px_1fr_auto_auto_auto]"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-[#f2d8a6]">{slot.name}</div>
                <div className="truncate text-[11px] text-[#8fb8ad]">{slot.source}</div>
              </div>
              <input
                type="text"
                value={urlDrafts[key] ?? slot.url}
                onChange={(e) => setUrlDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-full rounded border border-[#c9a96e]/35 bg-[#120e0a] px-2.5 py-1.5 font-mono text-xs text-[#efe3cc] focus:border-[#ecc980] focus:outline-none"
                placeholder="貼上 .glb 網址"
              />
              <button
                type="button"
                onClick={() => {
                  const val = (urlDrafts[key] ?? '').trim();
                  if (val) onOverrideSlot(key, val, '自訂 GLB 網址');
                }}
                className="whitespace-nowrap rounded border border-[#c9a96e]/45 bg-[#2e2318] px-3 py-1.5 text-xs text-[#f0dec0] transition-colors hover:bg-[#443321]"
              >
                套用網址
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded border border-[#6bc4b8]/50 bg-[#1a3330] px-3 py-1.5 text-xs text-[#c7f2eb] transition-colors hover:bg-[#234743]">
                <Upload className="h-3 w-3" />
                本地 .glb
                <input
                  type="file"
                  accept=".glb,.gltf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const blobUrl = URL.createObjectURL(file);
                    onOverrideSlot(key, blobUrl, `本地檔 (${file.name})`);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => onResetSlot(key)}
                title="還原為內建手作水墨模型"
                className="flex items-center justify-center gap-1 whitespace-nowrap rounded border border-[#c9a96e]/30 bg-[#1d1712] px-2.5 py-1.5 text-xs text-[#bfb29c] transition-colors hover:bg-[#2f251c] hover:text-[#f2e2c4]"
              >
                <RotateCcw className="h-3 w-3" />
                手作
              </button>
            </div>
          ))}
        </div>

        <h3 className="mb-3 mt-7 text-sm font-semibold tracking-wider text-[#d9ba82]">
          2. 線上搜尋 Mint.gg 免費 CC0 模型庫
        </h3>
        <div className="mb-2 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={loadingCatalog}
            onClick={handleFetchCatalog}
            className="whitespace-nowrap rounded-md border border-[#6bc4b8]/60 bg-[#1d3936] px-4 py-2 text-xs font-medium text-[#ccf5ee] transition-colors hover:bg-[#284f4b] disabled:opacity-60"
          >
            {loadingCatalog ? '載入中…' : '載入 Mint.gg 目錄'}
          </button>
          <div className="relative flex min-w-[200px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#a4957e]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋關鍵字：cat, monk, pagoda, lantern, teapot, fish…"
              className="w-full rounded-md border border-[#c9a96e]/40 bg-[#120e0a] py-2 pl-9 pr-3 text-xs text-[#efe3cc] focus:border-[#ecc980] focus:outline-none"
            />
          </div>
          <select
            value={targetSlot}
            onChange={(e) => setTargetSlot(e.target.value as AssetSlotKey)}
            className="rounded-md border border-[#c9a96e]/40 bg-[#120e0a] px-3 py-2 text-xs text-[#efe3cc] focus:border-[#ecc980] focus:outline-none"
          >
            {(Object.entries(slots) as Array<[AssetSlotKey, AssetSlotConfig]>).map(([k, s]) => (
              <option key={k} value={k}>
                套用到：{s.name}
              </option>
            ))}
          </select>
        </div>

        <p className="mb-3 text-xs text-[#b7cbb8]">{catalogStatus}</p>

        {catalog && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {matches.length === 0 ? (
              <p className="col-span-full text-xs text-[#b8a890]">
                找不到「{searchQuery}」相關模型，試試看 cat、monk、pagoda、fish、lantern、tree。
              </p>
            ) : (
              matches.map((item, idx) => {
                const glbUrl =
                  item.glb ??
                  item.url ??
                  (item.hash ? `https://cdn.mint.gg/owned-artifacts/${item.hash}` : '');
                if (!glbUrl) return null;
                const title = item.name ?? item.title ?? '未命名模型';
                return (
                  <div
                    key={`${title}-${idx}`}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[#6bc4b8]/35 bg-[#192927]/70 p-3 text-xs"
                  >
                    <div>
                      <div className="truncate font-semibold text-[#f2dfba]">{title}</div>
                      <div className="mt-0.5 text-[11px] text-[#9ac0b8]">
                        CC0 1.0 · {item.category ?? 'Mint.gg'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOverrideSlot(targetSlot, glbUrl, `Mint.gg (${title})`)}
                      className="w-full rounded border border-[#6bc4b8]/55 bg-[#20403c] px-2.5 py-1.5 text-[11px] text-[#cef7f0] transition-colors hover:bg-[#2a544f]"
                    >
                      套用到「{slots[targetSlot].name}」
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
