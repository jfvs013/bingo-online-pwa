insert into public.achievements (id, title, description, icon)
values
  ('primeira_quina', 'Primeira Quina', 'Complete sua primeira quina.', 'target'),
  ('bateu_na_trave', 'Bateu na Trave', 'Fique a uma pedra de completar uma cartela.', 'sparkles'),
  ('cartela_cheia', 'Cartela Cheia', 'Complete uma cartela inteira.', 'trophy'),
  ('host_veterano', 'Host Veterano', 'Crie e conduza varias salas de bingo.', 'crown'),
  ('sequencia_3', 'Sequencia de 3', 'Venca tres rodadas em sequencia.', 'flame')
on conflict (id) do nothing;
