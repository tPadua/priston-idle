export type MenuClassId =
  | 'mechanician'
  | 'fighter'
  | 'pikeman'
  | 'archer'
  | 'assassin'
  | 'knight'
  | 'atalanta'
  | 'priestess'
  | 'magician'
  | 'shaman';

export type MenuGameSession = Readonly<{
  contractVersion: 1;
  sessionType: 'LOCAL_QA_SESSION';
  adapter: 'LOCAL_QA_SESSION';
  characterId: string;
  characterName: string;
  classId: MenuClassId;
  level: number;
  head: number;
  body: number;
  mapId: number;
}>;
