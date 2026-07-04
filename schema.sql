-- 1. 중학 수학 게임 랭킹 테이블 생성
create table if not exists public.math_game_rankings (
    id uuid default gen_random_uuid() primary key,
    name text not null,
    score integer not null,
    max_stage integer not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. 행 수준 보안(RLS) 활성화
alter table public.math_game_rankings enable row level security;

-- 3. 정책 설정: 누구나 랭킹 정보를 조회(Select)할 수 있도록 허용
create policy "Allow public read access"
on public.math_game_rankings for select
using (true);

-- 4. 정책 설정: 누구나 새로운 랭킹을 등록(Insert)할 수 있도록 허용
create policy "Allow public insert access"
on public.math_game_rankings for insert
with check (true);

-- 5. 성능 최적화: 점수가 높은 순으로 정렬하기 위해 인덱스 생성
create index if not exists math_game_rankings_score_idx on public.math_game_rankings (score desc);
