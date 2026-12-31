-- Cover foreign-key lookups used when deleting or joining Game 06 room/player rows.
create index if not exists reaction_test_events_player_idx
  on public.reaction_test_events(player_id);

create index if not exists reaction_test_rooms_host_player_idx
  on public.reaction_test_rooms(host_player_id);
