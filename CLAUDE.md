# Siłownia

Aplikacja treningowa (PWA) dla dwóch osób: Macieja i jego partnerki. Działa na iPhonach, po dodaniu do ekranu początkowego. Interfejs w całości po polsku.

Pełny plan: architektura, model danych i etapy są w dokumencie „Siłownia: architektura, model danych i etapy”.

## Co robi aplikacja

- Zapis treningu siłowego: 2–3 tapnięcia na serię, ciężar i powtórzenia wypełnione z poprzedniego treningu.
- Timer przerwy startuje sam po zapisaniu serii i piszczy na końcu. Podczas treningu ekran nie gaśnie (Wake Lock).
- Plany treningowe (siłownia i bieganie), historia, rekordy, wykresy progresji, liczba serii na partię mięśniową w tygodniu.
- Propozycja progresji: gdy w każdej serii osiągnięto górną granicę zakresu powtórzeń, zaproponuj ciężar + krok ćwiczenia (domyślnie 2,5 kg).
- Bieganie: wpis ręczny (dystans, czas), tempo liczone automatycznie.
- Para: każde widzi treningi, cele i postępy drugiej osoby (tylko do odczytu). Porównanie w % przyrostu.
- Własne cele każdej osoby, pomiary ciała (masa, obwody).
- Najpierw offline: wszystko zapisuje się w telefonie, synchronizacja w tle.

## Stack

- TypeScript, React, Vite, vite-plugin-pwa
- Dexie (IndexedDB) jako baza w telefonie, źródło prawdy dla interfejsu
- Supabase (Postgres + anonymous sign-in + RLS) jako wspólna baza, od etapu 5
- Vercel (hosting, auto-deploy z gałęzi main), GitHub
- Zwykły CSS ze zmiennymi (bez Tailwinda i bibliotek komponentów)
- Ikony: Lucide. Wykresy: uPlot.

## Zasady danych i synchronizacji

- Każdy wiersz w Dexie: `id` (UUID nadawany w telefonie, wbudowane ćwiczenia mają stałe `ex-<klucz>`), `ownerId`, `updatedAt`, `deletedAt` (miękkie usuwanie). `updatedAt` ustawiają same hooki Dexie w `src/sync.ts`.
- Interfejs czyta i zapisuje tylko Dexie. `src/sync.ts` wysyła wiersze z `updatedAt` > ostatniej wysyłki do Supabase i pobiera dane partnera do tabeli `partner` (tylko do odczytu).
- W Supabase jest jedna tabela `records` (owner_id, tbl, id, data jsonb, updated_at, deleted_at, synced_at) zamiast kopii każdej tabeli. Dzięki temu zmiana modelu w telefonie nie wymaga zmian w bazie.
- Schemat bazy: `supabase/schema.sql` (do wklejenia w SQL Editor, można uruchamiać wielokrotnie). Logowanie: anonimowe konto Supabase + para łączona 6-znakowym kodem + kod odzyskiwania (`restore_account`).
- Konflikty: wygrywa ostatni zapis (każde edytuje tylko swoje dane).
- RLS: odczyt danych całej pary, zapis tylko własnych wierszy. Klucz w `src/config.ts` to klucz publishable (jawny). Nigdy nie używaj klucza secret/service_role w aplikacji.
- Zasada nadrzędna: projekt ma być w 100% darmowy (darmowe plany, bez płatnych API).
- Ciężar w kg (liczba z krokiem 0,25), dystans w metrach, czas w sekundach. Tempo, rekordy (Epley: ciężar × (1 + powt./30)) i objętość są liczone, nie przechowywane.
- Objętość: serie na partię mięśniową tygodniowo; mięsień główny = 1, pomocniczy = 0,5.

## Styl wizualny

Ciemny, surowy, techniczny. Liczby (ciężar, powtórzenia, czas) są bohaterem ekranu.

Kolory (zmienne CSS):

| Zmienna | Wartość | Użycie |
| --- | --- | --- |
| `--bg` | `#0D0D0C` | tło |
| `--surface` | `#161615` | pola, wiersze |
| `--line` | `#2B2A28` | linie podziału, obramowania 1px |
| `--text` | `#EDEBE6` | tekst i liczby |
| `--muted` | `#8C8981` | etykiety, jednostki |
| `--accent` | `#FF5A1F` | pomarańcz sygnałowy: tylko główna akcja i aktywny stan |
| `--ok` | `#C8F03C` | wyłącznie rekord / cel osiągnięty |

Typografia:

- Liczby i nagłówki: Barlow Condensed 600–700, `font-variant-numeric: tabular-nums`. Główna liczba na ekranie treningu ≥ 96px.
- Etykiety, jednostki, metadane: JetBrains Mono 400–500, wielkie litery, rozstrzelenie 0.06em, 12–14px.
- Fonty dołączone do aplikacji (self-hosted), żeby działały offline.

Kształty i układ:

- Narożniki 0–4px. Bez cieni, bez gradientów, bez rozmyć.
- Podział przez linie 1px i siatkę, nie przez „karty”.
- Obsługa jedną ręką: główne akcje w dolnej 1/3 ekranu, cele dotyku ≥ 56px, główny przycisk ≥ 72px wysokości.
- Uwzględniaj `safe-area-inset` iPhone'a.

Zakazy:

- Fioletowo-niebieskie gradienty, białe karty z dużym zaokrągleniem i cieniem, font Inter, emoji jako ikony.
- Generyczne teksty motywacyjne. Teksty mają być konkretne i krótkie: „Seria 3/4”, „Ostatnio 60 × 8”, „Przerwa 2:00”.

## Zasady pracy

- Maciej nie jest doświadczonym programistą: każdą decyzję tłumacz krótko i prosto, po polsku.
- Małe, testowalne etapy (lista w dokumencie z planem). Nie zaczynaj kolejnego etapu bez akceptacji.
- Po każdym etapie: instrukcja testu na iPhonie (adres z Vercela, dodanie do ekranu początkowego, co sprawdzić) i commit.
- Commity małe, opis po polsku w trybie rozkazującym, np. „Dodaj timer przerwy”.
- Nazwy w kodzie po angielsku, teksty w interfejsie po polsku (trzymane w jednym pliku z tekstami).
- Testuj w Safari na iOS: brak wibracji, dźwięk tylko po interakcji użytkownika (odblokuj AudioContext przy pierwszym tapnięciu), timer liczony od zapisanego czasu końca, nie od `setInterval`, żeby przeżył przełączenie aplikacji.
