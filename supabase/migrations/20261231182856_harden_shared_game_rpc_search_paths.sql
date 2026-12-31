alter function public.get_party_game_session(text,text,uuid) set search_path = '';
alter function public.save_party_game_session(text,text,uuid,bigint,text,integer,jsonb,jsonb) set search_path = '';
alter function public.touch_party_game_player(text,text,uuid) set search_path = '';
alter function public.set_party_game_private_states(text,text,uuid,jsonb) set search_path = '';