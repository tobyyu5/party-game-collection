create table if not exists public.undercover_word_pairs (
  id bigint generated always as identity primary key,
  mode text not null check (mode in ('classic','action')),
  word_a text not null,
  word_b text not null,
  created_at timestamptz not null default pg_catalog.now(),
  unique (mode, word_a, word_b)
);

alter table public.undercover_word_pairs enable row level security;
revoke all on public.undercover_word_pairs from anon, authenticated;

insert into public.undercover_word_pairs(mode, word_a, word_b) values
('classic','珍珠奶茶','奶茶'),
('classic','火鍋','燒烤'),
('classic','貓','狗'),
('classic','海邊','游泳池'),
('classic','飛機','火車'),
('classic','咖啡','茶'),
('classic','露營','野餐'),
('classic','蛋糕','甜甜圈'),
('classic','電影','影集'),
('classic','雨傘','雨衣'),
('classic','籃球','足球'),
('classic','漢堡','三明治'),
('classic','飯店','民宿'),
('classic','滑雪','溜冰'),
('classic','太陽','月亮'),
('classic','吉他','鋼琴'),
('classic','火車站','捷運站'),
('classic','便利商店','超市'),
('classic','早餐店','咖啡廳'),
('classic','夜市','百貨公司'),
('classic','KTV','電影院'),
('classic','動物園','水族館'),
('classic','博物館','美術館'),
('classic','公園','遊樂園'),
('classic','醫院','診所'),
('classic','學校','補習班'),
('classic','圖書館','書店'),
('classic','郵局','銀行'),
('classic','加油站','充電站'),
('classic','機場','港口'),
('classic','警察','消防員'),
('classic','老師','教練'),
('classic','廚師','烘焙師'),
('classic','牙醫','獸醫'),
('classic','記者','主播'),
('classic','演員','歌手'),
('classic','司機','外送員'),
('classic','建築師','室內設計師'),
('classic','攝影師','畫家'),
('classic','理髮師','美容師'),
('classic','颱風','地震'),
('classic','雷雨','下雪'),
('classic','日出','日落'),
('classic','春天','秋天'),
('classic','沙漠','森林'),
('classic','河流','瀑布'),
('classic','山洞','隧道'),
('classic','島嶼','半島'),
('classic','盆栽','花圃'),
('classic','玫瑰','向日葵'),
('classic','蘋果','水梨'),
('classic','芒果','鳳梨'),
('classic','西瓜','哈密瓜'),
('classic','葡萄','荔枝'),
('classic','草莓','櫻桃'),
('classic','檸檬','柳橙'),
('classic','香蕉','木瓜'),
('classic','芭樂','蓮霧'),
('classic','玉米','地瓜'),
('classic','馬鈴薯','芋頭'),
('classic','白飯','炒飯'),
('classic','水餃','鍋貼'),
('classic','包子','饅頭'),
('classic','牛肉麵','陽春麵'),
('classic','滷肉飯','雞肉飯'),
('classic','蚵仔煎','煎蛋'),
('classic','鹽酥雞','雞排'),
('classic','炸雞','烤雞'),
('classic','豆花','仙草'),
('classic','刨冰','冰淇淋'),
('classic','布丁','奶酪'),
('classic','蛋塔','可頌'),
('classic','吐司','貝果'),
('classic','披薩','蛋餅'),
('classic','壽司','生魚片'),
('classic','拉麵','烏龍麵'),
('classic','壽喜燒','涮涮鍋'),
('classic','滷味','關東煮'),
('classic','豆漿','牛奶'),
('classic','可樂','汽水'),
('classic','果汁','氣泡飲'),
('classic','紅茶','綠茶'),
('classic','拿鐵','美式咖啡'),
('classic','啤酒','氣泡酒'),
('classic','牙刷','梳子'),
('classic','洗髮精','沐浴乳'),
('classic','毛巾','浴巾'),
('classic','牙膏','漱口水'),
('classic','肥皂','洗手乳'),
('classic','洗衣機','烘衣機'),
('classic','電風扇','冷氣'),
('classic','電鍋','微波爐'),
('classic','烤箱','氣炸鍋'),
('classic','冰箱','冷凍櫃'),
('classic','吸塵器','掃地機器人'),
('classic','電視','投影機'),
('classic','手機','平板'),
('classic','筆電','桌機'),
('classic','鍵盤','滑鼠'),
('classic','耳機','喇叭'),
('classic','相機','攝影機'),
('classic','手錶','鬧鐘'),
('classic','眼鏡','墨鏡'),
('classic','帽子','安全帽'),
('classic','外套','雨衣'),
('classic','襯衫','T恤'),
('classic','牛仔褲','運動褲'),
('classic','球鞋','皮鞋'),
('classic','拖鞋','涼鞋'),
('classic','背包','行李箱'),
('classic','鉛筆','原子筆'),
('classic','橡皮擦','立可帶'),
('classic','筆記本','日記本'),
('classic','信封','明信片'),
('classic','剪刀','美工刀'),
('classic','膠水','膠帶'),
('classic','尺','量角器'),
('classic','書桌','餐桌'),
('classic','沙發','躺椅'),
('classic','床墊','睡袋'),
('classic','窗戶','陽台'),
('classic','電梯','手扶梯'),
('classic','樓梯','斜坡'),
('classic','門鎖','門把'),
('classic','鑰匙','門卡'),
('classic','蠟燭','手電筒'),
('classic','盆子','水桶'),
('classic','杯子','馬克杯'),
('classic','碗','盤子'),
('classic','筷子','湯匙'),
('classic','鍋子','平底鍋'),
('classic','菜刀','水果刀'),
('classic','砧板','餐墊'),
('classic','洗碗精','洗衣精'),
('classic','垃圾桶','回收桶'),
('classic','衣架','曬衣夾'),
('classic','棉被','毯子'),
('classic','枕頭','抱枕'),
('classic','口罩','面罩'),
('classic','髮夾','髮圈'),
('classic','生日','紀念日'),
('classic','婚禮','畢業典禮'),
('classic','過年','中秋節'),
('classic','萬聖節','聖誕節'),
('classic','端午節','元宵節'),
('classic','週末','連假'),
('classic','早餐','宵夜'),
('classic','午餐','晚餐'),
('classic','上班','上課'),
('classic','旅行','出差'),
('classic','登山','健行'),
('classic','跑步','快走'),
('classic','游泳','潛水'),
('classic','瑜伽','皮拉提斯'),
('classic','拳擊','跆拳道'),
('classic','桌球','羽球'),
('classic','排球','躲避球'),
('classic','棒球','壘球'),
('classic','滑板','直排輪'),
('classic','單車','機車'),
('classic','汽車','計程車'),
('classic','公車','客運'),
('classic','高鐵','台鐵'),
('classic','渡輪','遊艇'),
('classic','露天溫泉','三溫暖'),
('classic','按摩','整復'),
('classic','釣魚','捕蝦'),
('classic','種菜','種花'),
('classic','烤肉','煮火鍋'),
('classic','洗車','打蠟'),
('classic','拍照','錄影'),
('classic','唱歌','跳舞'),
('classic','畫畫','寫書法'),
('classic','拼圖','積木'),
('classic','麻將','撲克牌'),
('classic','西洋棋','象棋'),
('classic','桌遊','電玩'),
('classic','抽獎','刮刮樂'),
('classic','猜拳','擲骰子'),
('classic','講笑話','說故事'),
('classic','打電話','視訊'),
('classic','傳簡訊','寄電子郵件'),
('classic','網購','逛街'),
('classic','付款','轉帳'),
('classic','存錢','投資'),
('classic','租屋','買房'),
('classic','搬家','裝潢'),
('classic','修車','洗車'),
('classic','修水管','通馬桶'),
('classic','充電','換電池'),
('classic','下載','上傳'),
('classic','登入','註冊'),
('classic','搜尋','瀏覽'),
('classic','直播','錄播'),
('classic','遊戲直播','線上課程'),
('classic','會議','面試'),
('classic','讀書','考試'),
('classic','面試','報到'),
('classic','求婚','告白'),
('classic','分手','離婚'),
('action','打氣筒打氣','通馬桶'),
('action','拉弓射箭','拉彈弓'),
('action','划船','滑雪'),
('action','釣竿收網','風箏收線'),
('action','轉開瓶蓋','轉開水龍頭'),
('action','搖調酒雪克杯','搖骰盅'),
('action','用螺絲起子鎖螺絲','用鑰匙開門'),
('action','打羽毛球','打網球'),
('action','揮蒼蠅拍','揮球拍'),
('action','投籃','丟垃圾進垃圾桶'),
('action','剝橘子','剝水煮蛋'),
('action','硬舉','吊單槓'),
('action','磨抹茶粉','用打蛋器打發'),
('action','使用電鑽','使用衝鋒槍')
on conflict (mode, word_a, word_b) do nothing;

create or replace function public.start_undercover_game(
  p_room_code text,
  p_player_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_count integer;
  v_i integer := 0;
  v_role text;
  v_word text;
  v_pair jsonb;
  v_mode text;
  v_order uuid[] := array[]::uuid[];
  v_player_id uuid;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and expires_at > pg_catalog.now();
  if not found or v_room.game_slug <> 'undercover' or v_room.host_player_id <> p_player_id then
    raise exception 'Only the host of this Undercover room can start the game.';
  end if;
  if v_room.status <> 'lobby' then raise exception 'The game has already started.'; end if;
  select * into v_session from public.game_sessions where room_id = v_room.id and game_slug = 'undercover';
  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if v_count < 4 or v_count > 12 then raise exception 'Undercover requires 4 to 12 players.'; end if;
  if coalesce((v_session.state->>'civilians')::integer,0) < 1
    or coalesce((v_session.state->>'undercover')::integer,-1) < 0
    or coalesce((v_session.state->>'blank')::integer,-1) < 0
    or (v_session.state->>'civilians')::integer
      + (v_session.state->>'undercover')::integer
      + (v_session.state->>'blank')::integer <> v_count then
    raise exception 'Please save a valid role configuration before starting.';
  end if;

  v_mode := coalesce(v_session.state->>'mode','classic');
  select pg_catalog.jsonb_build_array(word_a, word_b) into v_pair
  from public.undercover_word_pairs
  where mode = v_mode
  order by pg_catalog.random()
  limit 1;
  if v_pair is null then raise exception 'No word pairs are configured for this mode.'; end if;

  delete from public.undercover_assignments where room_id = v_room.id;
  delete from public.undercover_ready where room_id = v_room.id;

  for v_player_id in
    select id from public.room_players where room_id = v_room.id order by pg_catalog.random()
  loop
    v_i := v_i + 1;
    if v_i <= (v_session.state->>'civilians')::integer then
      v_role := 'civilian'; v_word := v_pair->>0;
    elsif v_i <= (v_session.state->>'civilians')::integer + (v_session.state->>'undercover')::integer then
      v_role := 'undercover'; v_word := v_pair->>1;
    else
      v_role := 'blank'; v_word := null;
    end if;
    insert into public.undercover_assignments(room_id, player_id, role, secret_word)
    values(v_room.id, v_player_id, v_role, v_word);
    v_order := pg_catalog.array_append(v_order, v_player_id);
  end loop;

  update public.rooms set status = 'playing', updated_at = pg_catalog.now() where id = v_room.id;
  update public.game_sessions
  set phase = 'reveal',
      round_number = 1,
      state = v_session.state || pg_catalog.jsonb_build_object(
        'current_player_ids', to_jsonb(v_order),
        'current_turn_index', 0
      ),
      revision = revision + 1,
      updated_at = pg_catalog.now()
  where room_id = v_room.id;
  return true;
end;
$$;

grant execute on function public.start_undercover_game(text,uuid) to anon, authenticated;
