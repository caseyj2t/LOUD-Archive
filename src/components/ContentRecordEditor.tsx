import { Plus, Trash2 } from "lucide-react";
import {
  isGameData,
  isPlayer,
  isTimelineItem,
  type ContentItem,
  type ContentSection,
} from "../data/siteContent";
import type { GameData, ResultItem } from "../data/loudData";
import type { Player } from "../data/playerData";
import type { TimelineItem } from "../data/siteContent";

type Props = {
  section: ContentSection;
  item: ContentItem;
  modalities: GameData[];
  allowIdEdit: boolean;
  onChange: (item: ContentItem) => void;
};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition focus:border-[#A3FF12]/60 focus:ring-2 focus:ring-[#A3FF12]/15 read-only:cursor-not-allowed read-only:opacity-60";
const smallButtonClass =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-bold text-zinc-300 transition hover:border-red-400/40 hover:text-red-200";

function Field({
  label,
  value,
  onChange,
  type = "text",
  help,
  readOnly = false,
  required = false,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  help?: string;
  readOnly?: boolean;
  required?: boolean;
}) {
  return (
    <label className="block space-y-2 text-sm font-semibold">
      {label}
      <input
        className={`${fieldClass} ${type === "color" ? "h-12 cursor-pointer p-1" : ""}`}
        type={type}
        min={type === "number" ? 1 : undefined}
        step={type === "number" ? 1 : undefined}
        value={value}
        readOnly={readOnly}
        required={required}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {help && <span className="block text-xs font-normal leading-5 text-zinc-500">{help}</span>}
    </label>
  );
}

function TextareaField({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="block space-y-2 text-sm font-semibold">
      {label}
      <textarea
        className={`${fieldClass} resize-y leading-6`}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

function StringListEditor({
  label,
  items,
  onChange,
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  const listId = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  function updateItem(index: number, value: string) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? value : item)));
  }

  function removeItem(index: number) {
    onChange(items.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <fieldset className="space-y-3 rounded-2xl border border-white/10 bg-zinc-950/40 p-4">
      <legend className="px-2 text-sm font-bold text-zinc-200">{label}</legend>
      {items.length === 0 && <p className="text-xs text-zinc-500">Nenhum item adicionado.</p>}
      {items.map((item, index) => (
        <div key={`${label}-${index}`} className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`${listId}-${index}`}>{`${label}, item ${index + 1}`}</label>
          <input
            id={`${listId}-${index}`}
            className={fieldClass}
            value={item}
            placeholder={placeholder}
            onChange={(event) => updateItem(index, event.currentTarget.value)}
          />
          <button
            type="button"
            className={smallButtonClass}
            aria-label={`Remover item ${index + 1} de ${label}`}
            onClick={() => removeItem(index)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="inline-flex items-center gap-2 text-xs font-bold text-[#A3FF12] hover:text-white"
        onClick={() => onChange([...items, ""])}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Adicionar item
      </button>
    </fieldset>
  );
}

function ResultEditor({
  result,
  index,
  onChange,
  onRemove,
}: {
  result: ResultItem;
  index: number;
  onChange: (result: ResultItem) => void;
  onRemove: () => void;
}) {
  return (
    <fieldset className="space-y-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-zinc-200">Resultado {index + 1}</h4>
        <button type="button" className={smallButtonClass} onClick={onRemove}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Remover
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data" value={result.date} onChange={(date) => onChange({ ...result, date })} />
        <Field label="Colocação" value={result.place} onChange={(place) => onChange({ ...result, place })} />
        <Field label="Evento" value={result.event} onChange={(event) => onChange({ ...result, event })} />
        <div className="sm:col-span-2">
          <TextareaField label="Resumo" value={result.note} onChange={(note) => onChange({ ...result, note })} rows={2} />
        </div>
      </div>
    </fieldset>
  );
}

function ModalityEditor({
  item,
  allowIdEdit,
  onChange,
}: {
  item: GameData;
  allowIdEdit: boolean;
  onChange: (item: GameData) => void;
}) {
  function updateResult(index: number, result: ResultItem) {
    onChange({ ...item, results: item.results.map((current, resultIndex) => resultIndex === index ? result : current) });
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h3 className="text-sm font-bold text-zinc-100">Identidade da modalidade</h3>
          <p className="mt-1 text-xs leading-5 text-zinc-500">Nome, status e links que aparecem na página da modalidade.</p>
        </div>
        <Field
          label="ID interno"
          value={item.id}
          required
          readOnly={!allowIdEdit}
          help={allowIdEdit ? "Identificador único, por exemplo: street-fighter." : "O ID de registros existentes fica bloqueado para preservar vínculos com o Players Hub."}
          onChange={(id) => onChange({ ...item, id })}
        />
        <Field label="Nome da modalidade" value={item.label} required onChange={(label) => onChange({ ...item, label })} />
        <Field label="Status" value={item.status} onChange={(status) => onChange({ ...item, status })} />
        <Field
          label="Link do arquivo externo"
          value={item.archiveUrl}
          type="url"
          help="Use um endereço HTTPS. Deixe vazio se não houver link."
          onChange={(archiveUrl) => onChange({ ...item, archiveUrl })}
        />
        <div className="sm:col-span-2">
          <TextareaField label="Descrição" value={item.description} onChange={(description) => onChange({ ...item, description })} />
        </div>
        <div className="sm:col-span-2">
          <TextareaField label="Panorama / mercado" value={item.marketWatch} onChange={(marketWatch) => onChange({ ...item, marketWatch })} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <StringListEditor
          label="Elenco atual"
          items={item.currentRoster}
          placeholder="Nome do jogador"
          onChange={(currentRoster) => onChange({ ...item, currentRoster })}
        />
        <StringListEditor
          label="Comissão e staff"
          items={item.staff}
          placeholder="Nome e função"
          onChange={(staff) => onChange({ ...item, staff })}
        />
        <StringListEditor
          label="Conquistas"
          items={item.achievements}
          placeholder="Título ou conquista"
          onChange={(achievements) => onChange({ ...item, achievements })}
        />
        <StringListEditor
          label="Movimentações recentes"
          items={item.recentMoves}
          placeholder="Data e descrição"
          onChange={(recentMoves) => onChange({ ...item, recentMoves })}
        />
      </div>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Resultados e arquivo competitivo</h3>
            <p className="mt-1 text-xs text-zinc-500">Cada resultado tem data, colocação, evento e resumo.</p>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-4 py-2 text-xs font-black text-zinc-950"
            onClick={() => onChange({ ...item, results: [...item.results, { date: "", place: "", event: "", note: "" }] })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Adicionar resultado
          </button>
        </div>
        {item.results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-zinc-500">Nenhum resultado cadastrado.</p>
        ) : item.results.map((result, index) => (
          <ResultEditor
            key={`${result.date}-${result.event}-${index}`}
            result={result}
            index={index}
            onChange={(nextResult) => updateResult(index, nextResult)}
            onRemove={() => onChange({ ...item, results: item.results.filter((_, resultIndex) => resultIndex !== index) })}
          />
        ))}
      </section>
    </div>
  );
}

function PlayerEditor({
  item,
  modalities,
  allowIdEdit,
  onChange,
}: {
  item: Player;
  modalities: GameData[];
  allowIdEdit: boolean;
  onChange: (item: Player) => void;
}) {
  const selectedModalityExists = modalities.some((modality) => modality.id === item.modalityId);

  function updateModality(modalityId: string) {
    const modality = modalities.find((option) => option.id === modalityId);
    onChange({
      ...item,
      modalityId,
      modality: modality?.label ?? item.modality,
    });
  }

  function updateRoleCategory(roleCategory: string) {
    if (roleCategory === "player" || roleCategory === "coach" || roleCategory === "staff") {
      onChange({ ...item, roleCategory });
    }
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h3 className="text-sm font-bold text-zinc-100">Perfil do integrante</h3>
          <p className="mt-1 text-xs leading-5 text-zinc-500">Dados de identificação, modalidade, categoria e posição no grid.</p>
        </div>
        <Field
          label="ID interno"
          value={item.id}
          required
          readOnly={!allowIdEdit}
          help={allowIdEdit ? "Identificador único para este perfil." : "O ID de registros existentes não pode ser alterado."}
          onChange={(id) => onChange({ ...item, id })}
        />
        <Field label="Nickname" value={item.nickname} required onChange={(nickname) => onChange({ ...item, nickname })} />
        <Field label="Nome real" value={item.realName} onChange={(realName) => onChange({ ...item, realName })} />
        <Field label="Nacionalidade" value={item.nationality} onChange={(nationality) => onChange({ ...item, nationality })} />
        <Field label="Sigla do país" value={item.flag} help="Exemplo: BR, AR, PT." onChange={(flag) => onChange({ ...item, flag: flag.toUpperCase() })} />
        <Field label="Função" value={item.role} onChange={(role) => onChange({ ...item, role })} />
        <label className="block space-y-2 text-sm font-semibold">
          Categoria
          <select
            className={fieldClass}
            value={item.roleCategory}
            onChange={(event) => updateRoleCategory(event.currentTarget.value)}
          >
            <option value="player">Jogador</option>
            <option value="coach">Coach</option>
            <option value="staff">Staff</option>
          </select>
        </label>
        <Field
          label="Posição no grid"
          type="number"
          value={item.gridPosition ?? ""}
          help="Número menor aparece primeiro na modalidade. Deixe vazio para manter a ordem atual."
          onChange={(value) => {
            const gridPosition = value === "" ? undefined : Number(value);
            onChange({ ...item, gridPosition });
          }}
        />
        <Field label="Na LOUD desde" value={item.joinDate} onChange={(joinDate) => onChange({ ...item, joinDate })} />
        <label className="block space-y-2 text-sm font-semibold">
          Modalidade
          <select className={fieldClass} value={item.modalityId} onChange={(event) => updateModality(event.currentTarget.value)}>
            <option value="">Selecione uma modalidade</option>
            {!selectedModalityExists && item.modalityId && <option value={item.modalityId}>{item.modality}</option>}
            {modalities.map((modality) => <option key={modality.id} value={modality.id}>{modality.label}</option>)}
          </select>
        </label>
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950/40 p-4">
        <h3 className="mb-3 text-sm font-bold text-zinc-100">Apresentação</h3>
        <TextareaField label="Destaque / biografia" value={item.highlight} onChange={(highlight) => onChange({ ...item, highlight })} rows={5} />
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950/40 p-4">
        <h3 className="mb-1 text-sm font-bold text-zinc-100">Identidade visual</h3>
        <p className="mb-3 text-xs leading-5 text-zinc-500">Ajuste as cores usadas no avatar estilizado do perfil.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cor de destaque" type="color" value={item.signaturePalette[0]} onChange={(color) => onChange({ ...item, signaturePalette: [color, item.signaturePalette[1]] })} />
          <Field label="Cor de fundo" type="color" value={item.signaturePalette[1]} onChange={(color) => onChange({ ...item, signaturePalette: [item.signaturePalette[0], color] })} />
        </div>
      </section>
    </div>
  );
}

function TimelineEditor({
  item,
  allowIdEdit,
  onChange,
}: {
  item: TimelineItem;
  allowIdEdit: boolean;
  onChange: (item: TimelineItem) => void;
}) {
  return (
    <div className="grid gap-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h3 className="text-sm font-bold text-zinc-100">Marco da linha do tempo</h3>
        <p className="mt-1 text-xs leading-5 text-zinc-500">Título, ano e descrição exibidos no histórico da organização.</p>
      </div>
      <Field
        label="ID interno"
        value={item.id}
        required
        readOnly={!allowIdEdit}
        help={allowIdEdit ? "Identificador único do marco." : "O ID de registros existentes não pode ser alterado."}
        onChange={(id) => onChange({ ...item, id })}
      />
      <Field label="Ano" value={item.year} required onChange={(year) => onChange({ ...item, year })} />
      <div className="sm:col-span-2">
        <Field label="Título" value={item.title} required onChange={(title) => onChange({ ...item, title })} />
      </div>
      <div className="sm:col-span-2">
        <TextareaField label="Descrição" value={item.description} onChange={(description) => onChange({ ...item, description })} rows={5} />
      </div>
    </div>
  );
}

export default function ContentRecordEditor({ section, item, modalities, allowIdEdit, onChange }: Props) {
  if (section === "modalities" && isGameData(item)) {
    return <ModalityEditor item={item} allowIdEdit={allowIdEdit} onChange={onChange} />;
  }
  if (section === "players" && isPlayer(item)) {
    return <PlayerEditor item={item} modalities={modalities} allowIdEdit={allowIdEdit} onChange={onChange} />;
  }
  if (section === "timeline" && isTimelineItem(item)) {
    return <TimelineEditor item={item} allowIdEdit={allowIdEdit} onChange={onChange} />;
  }
  return <p role="alert" className="text-sm text-red-200">Os dados deste registro não correspondem à seção selecionada.</p>;
}
