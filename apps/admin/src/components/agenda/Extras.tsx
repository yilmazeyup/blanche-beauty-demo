import { LENGTH_NAMES, SHAPE_NAMES, type L10n } from '@blanche/shared';
import { useEffect, useState } from 'react';

import { HuidlyError, seesMoney, teamBlob, teamCall, useHuidlyTeam } from '../../huidly/client';
import { readNote, type Catalog, type LiveRequest } from '../../huidly/data';
import { useI18n } from '../../i18n';
import { photoUrl } from '../../photos';
import { Icon, SHAPE_ICON } from '../Icon';
import { OverPage } from './Dialogs';

// What a booking asked for besides the treatment, as chips: the nail art of its level, colour, look, the nails' length
// and shape, the drink to have ready from Blanche Café, how many photos of her nails she added, quiet or a chat, and her
// own words. The fields Huidly sends since 8 Dec 2026 win over the note; older bookings have only the note.

/** The names of the nail art designs within the levels (booking contract of 8 Dec 2026); Latin in every language. */
const DESIGNS: Record<string, string> = {
  swirls: 'Swirls',
  dots: 'Dots',
  stripes: 'Stripes',
  french: 'French',
  'gel-polish': 'Gel polish',
  chrome: 'Chrome',
  'blooming-gel': 'Blooming gel',
  babyboom: 'Babyboom',
};

const shapeName = (id: string) => (SHAPE_NAMES as Record<string, L10n | undefined>)[id];
const lengthName = (id: string) => (LENGTH_NAMES as Record<string, L10n | undefined>)[id];

export function NoteChips({ r, catalog, photos = true }: { r: LiveRequest; catalog: Catalog | null; photos?: boolean }) {
  const { t, say, eurExact } = useI18n();
  const money = seesMoney(useHuidlyTeam());
  const note = readNote(r.note, catalog);
  const treatment = catalog?.treatments.find((x) => x.id === r.treatment);
  const level = treatment?.level ?? 0;
  const art = r.nailArt?.length ? r.nailArt : note.art;
  const shapeId = r.shape ?? note.shape?.id ?? null;
  const lengthId = r.length ?? note.length?.id ?? null;
  const coffeeId = r.coffee ?? null;
  const coffee = coffeeId ? catalog?.cafe?.menu?.find((m) => m.id === coffeeId) : null;
  const coffeeName = coffee ? (typeof coffee.name === 'string' ? coffee.name : say(coffee.name, coffeeId ?? '')) : (note.coffee ?? coffeeId);
  const photoCount = r.photos ?? note.photos;
  const has = level > 0 || art.length || note.extras.length || note.colour || note.look || shapeId || lengthId || coffeeName || photoCount || note.moment || note.words;
  if (!has) return null;
  const designName = (id: string) => (id === 'mixed' ? t('cal.art.mixed') : (DESIGNS[id] ?? id.replace(/-/g, ' ')));
  return (
    <div className="req-note">
      {level > 0 || art.length ? (
        <span className="note-chip">
          <Icon name="wand" size={14} />
          <em>{level > 0 ? t('cal.art.level', { n: level }) : t('req.extras')}</em>
          {art.map(designName).join(', ')}
        </span>
      ) : null}
      {note.extras.length ? (
        <span className="note-chip">
          <Icon name="wand" size={14} />
          <em>{t('req.extras')}</em>
          {note.extras.map((x) => (x.known && money ? `${say(x.known.name, x.name)} (${x.known.from ? `${t('req.fromShort')} ` : ''}${eurExact(x.known.price)})` : x.known ? say(x.known.name, x.name) : x.name)).join(', ')}
        </span>
      ) : null}
      {note.colour ? (
        <span className="note-chip">
          <i className="swatch" style={{ background: note.colour.shade?.hex ?? 'transparent' }} />
          <em>{t('req.colour')}</em>
          {note.colour.name}
        </span>
      ) : null}
      {note.look ? (
        <span className="note-chip note-look">
          {note.look.known ? <img src={photoUrl(note.look.known.photo)} alt="" /> : <Icon name="heart" size={14} />}
          <em>{t('req.look')}</em>
          {note.look.name}
        </span>
      ) : null}
      {lengthId ? (
        <span className="note-chip">
          <Icon name="ruler" size={14} />
          <em>{t('req.length')}</em>
          {say(lengthName(lengthId), note.length?.name ?? lengthId)}
        </span>
      ) : null}
      {shapeId ? (
        <span className="note-chip">
          <Icon name={SHAPE_ICON[shapeId] ?? 'polish'} size={15} stroke={1.7} />
          <em>{t('req.shape')}</em>
          {say(shapeName(shapeId), note.shape?.name ?? shapeId)}
        </span>
      ) : null}
      {coffeeName ? (
        <span className="note-chip note-coffee">
          <Icon name="cup" size={15} />
          <em>{t('cal.coffee')}</em>
          {coffeeName}
        </span>
      ) : null}
      {note.moment ? (
        <span className="note-chip">
          <Icon name={note.moment === 'quiet' ? 'moon' : 'chat'} size={14} />
          <em>{t('req.moment')}</em>
          {t(note.moment === 'quiet' ? 'req.moment.quiet' : 'req.moment.chat')}
        </span>
      ) : null}
      {photoCount && !photos ? (
        <span className="note-chip">
          <Icon name="image" size={15} />
          <em>{t('cal.photos')}</em>
          {t('cal.photosCount', { n: photoCount })}
        </span>
      ) : null}
      {note.words ? (
        <q className="req-words" dir="auto">
          {note.words}
        </q>
      ) : null}
      {photoCount && photos ? <BookingPhotos id={r.id} /> : null}
    </div>
  );
}

type PhotoInfo = { id: string; mime: string; size: number; at: string };

/** The photos of her own nails she added to the booking: only for the team, loaded with the team token. */
export function BookingPhotos({ id }: { id: string }) {
  const { t } = useI18n();
  const [urls, setUrls] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (async () => {
      try {
        const { photos } = await teamCall<{ photos: PhotoInfo[] }>(`/afspraak-fotos/${encodeURIComponent(id)}`);
        for (const p of photos.slice(0, 3)) {
          const blob = await teamBlob(`/afspraak-fotos/${encodeURIComponent(id)}/${encodeURIComponent(p.id)}`);
          made.push(URL.createObjectURL(blob));
        }
        if (alive) setUrls([...made]);
      } catch (e) {
        if (alive) setFailed(!(e instanceof HuidlyError && e.status === 404));
        if (alive) setUrls([]);
      }
    })();
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [id]);
  if (failed) return <span className="req-none">{t('cal.photosFailed')}</span>;
  if (!urls) return <span className="req-none">{t('cal.photosLoading')}</span>;
  if (!urls.length) return null;
  return (
    <div className="booking-photos">
      <em>{t('cal.photos')}</em>
      <div>
        {urls.map((u, i) => (
          <button key={u} type="button" onClick={() => setBig(u)} aria-label={t('cal.photoOpen', { n: i + 1 })}>
            <img src={u} alt="" />
          </button>
        ))}
      </div>
      {big ? (
        <OverPage>
          <div className="photo-big" role="dialog" aria-modal="true" onClick={() => setBig(null)}>
            <img src={big} alt="" />
          </div>
        </OverPage>
      ) : null}
    </div>
  );
}
