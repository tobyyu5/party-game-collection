drop policy if exists reaction_test_rooms_deny_client on public.reaction_test_rooms;
create policy reaction_test_rooms_deny_client on public.reaction_test_rooms
  for all to anon, authenticated using (false) with check (false);

drop policy if exists reaction_test_players_deny_client on public.reaction_test_players;
create policy reaction_test_players_deny_client on public.reaction_test_players
  for all to anon, authenticated using (false) with check (false);

drop policy if exists reaction_test_events_deny_client on public.reaction_test_events;
create policy reaction_test_events_deny_client on public.reaction_test_events
  for all to anon, authenticated using (false) with check (false);
