#!/usr/bin/env perl
# Find real video clips in the private caption index (collect.pl fills it on his PC), printed like captionsearch.pl:
#   perl tools/real-video/index/search.pl "what do you mean" [how many, default 10] [options]
# For each match: the channel and video title, a YouTube link with the time (paste it in the clip page's "add a
# clip"), the exact start and end of the line (and of the words themselves where YouTube gave word times), the
# caption kind, whether the video is still online, and the line with two lines before and after it, with times.
#
# What to search:
#   "what do you mean"                  the exact words, in this order (punctuation and case don't matter)
#   "what do you mean | what did you mean"   any of these
#   "call ~3 back"                      both, at most 3 words apart, either order ("call you back", "call me back";
#                                       plain ~ = 10 words)
#   "tire*"                             a word starting with this (tired, tiring)
# Options:
#   --page 2        the next results (as many as asked for, default 10; no limit)
#   --skip 123,456  leave these lines out (the page's next results: everything it doesn't show yet)
#   --forms         any forms (the page's "Any forms"): shake also finds shakes, shook, shaken, shaking; hand, hands;
#                   didn't = did not = didnt; and the words in order with up to 2 words between ("shake his hand").
#                   Order: the phrase as typed, then with words between, then other forms (WordForms.pm)
#   --human         only uploaded (human) captions: their text is exact; auto-captions can mishear
#   --channel office,friends   only these channels (part of the name is enough); --not snl,colbert leaves them out
#   --all           also videos that can't be embedded or were found gone (the clip page can't play them)
#   --no-check      skip the online check (YouTube oEmbed: 200 = online, 404 = gone, 401/403 = private or no embed)
#   --show breaking-bad   only this TV show (a student's favorite; part of the name is enough, "-" = a space);
#                   --shows lists the shows and how much of each is searchable
#   --for NAME      who the clips are for (the page's "For:"): that student's channels, songs or shows first, and
#                   for a beginner (level a1) very simple lines first; profiles.json in the data folder (his PC only)
#   --channels      the channels in the index and how many of their videos are searchable
#   --calls         only phone calls (the page's 📞 switch): the phrase where someone is on the phone; "#calls" alone =
#                   every phone call, the most phone-like first
#   --clip          under each result, its clip entry for docs/real-video/words/<word>.json (v, s, e, line, an empty
#                   note, around = one line before and after), ready to paste once the clip is watched
# One result per video (the best line; "+2 more" says how many others it has), channels taken in turn, short lines
# first. A scene found in several videos (a compilation and its own clip) is shown once, human captions first, and
# "same scene also in …" names the other videos (use one of them if this one goes offline).
# Then watch each clip in the clip page before choosing it, as CLAUDE.md says.
#
# The index is private (YouTube's terms don't allow downloading captions; he chose this for his own use): never put
# what it prints into this repo, a page or a commit, except the few clip lines saved in docs/real-video/words/.
use strict; use warnings; use utf8;
# This script's folder, also when started as C:...llect.pl (FindBin gets that wrong in Git Bash's Perl).
our $BIN; BEGIN { ($BIN = __FILE__) =~ tr{\\}{/}; $BIN =~ s{/[^/]*$}{} or $BIN = '.'; unshift @INC, $BIN }
use CaptionIndex; use WordForms qw(word_forms phrase_variants little_word);
use List::Util qw(min max first product); use JSON::PP;
binmode STDOUT, ':encoding(UTF-8)'; binmode STDERR, ':encoding(UTF-8)';

my (%opt, @args);
@ARGV = map { my $x = $_; utf8::decode($x); $x } @ARGV;
while (@ARGV) {
  my $arg = shift @ARGV;
  if ($arg =~ /^--(page|channel|not|show|for|skip)$/) { push @{$opt{$1}}, shift @ARGV }
  elsif ($arg =~ /^--(page|channel|not|show|for|skip)=(.*)$/) { push @{$opt{$1}}, $2 }
  elsif ($arg =~ /^--(human|all|no-check|channels|shows|clip|json|forms|calls|help)$/) { $opt{$1} = 1 }
  elsif ($arg =~ /^--/) { die "unknown option $arg (see the top of $0)\n" }
  else { push @args, $arg }
}
my $db = db_path();
die "No caption index yet ($db). Start the collector: perl tools/real-video/index/collect.pl --install\n" unless -e $db;
if ($opt{channels}) { list_channels(); exit }
if ($opt{shows}) { list_shows(); exit }
my ($query, $limit) = @args;
die "usage: perl tools/real-video/index/search.pl \"phrase\" [how many] [--page N] [--human] [--channel x,y] [--not x] [--all] [--no-check]\n"
  unless defined $query && $query =~ /\S/;
$limit = 10 unless defined $limit && $limit =~ /^\d+$/ && $limit > 0;

# 📞 Phone calls (his wish, Dec 8: "another thing I want to get is phone calls"): "#calls" = clips where someone is
# on the phone, the most phone-like first (the more signs of a call in the line and the 4 lines on each side, the
# higher); --calls (the page's 📞 switch) keeps any search, number talk too, to lines in a phone call (a strong sign
# within 6 lines, or two weaker ones within 3). Strong signs are said on the phone; weaker ones help (they are said
# in shops and offices too, or about a call).
our @CALL_STRONG = ("thanks for calling", "thank you for calling", "thanks for holding", "thank you for holding",
  "thanks for taking my call", "thank you for taking my call", "can I speak to", "may I speak to", "could I speak to",
  "can I speak with", "may I speak with", "could I speak with", "I'd like to speak to", "I'd like to speak with",
  "who's calling", "who is calling", "who am I speaking", "speaking how can I help", "speaking how may I help",
  "direct your call", "please hold", "hold please", "you on hold", "you've reached", "you have reached",
  "leave a message", "leave me a message", "after the beep", "after the tone", "voicemail", "voice mail",
  "call you back", "call me back", "calling you back", "calling me back", "returning your call", "return my call",
  "missed your call", "I'm calling about", "I'm calling to", "I'm calling because", "I'm calling from",
  "I'm calling for", "I'm calling on behalf", "I am calling", "I was calling", "I was just calling", "just calling to",
  "you're breaking up", "are you still there", "wrong number", "transfer you", "put you through to",
  "what's your emergency", "your call is important", "call may be recorded", "press one", "press 1", "press two",
  "press 2");
our @CALL_MORE = ("on the phone", "hang up", "hung up", "pick up the phone", "answer the phone", "answer your phone",
  "other line", "on the line", "give me a call", "give you a call", "I'll call you", "talk to you later",
  "how can I help you", "how may I help you", "I'd like to make", "I'd like to book", "I'd like to order",
  "I'd like to cancel", "I'd like to schedule", "I'd like to reserve", "an appointment", "reservation",
  "pickup or delivery", "pick up or delivery", "for the order", "your last name", "spell that", "spell your",
  "phone number", "account number", "date of birth", "last four", "confirmation number", "billing address",
  "it's me", "can you hear me", "connect you", "speakerphone", "on speaker", "hello hello", "one moment please");
# Not a call: "Can I speak to you for a second?" is said face to face.
our $CALL_NOT = qr/(?:can|could|may) i (?:speak|talk) (?:to|with) you\b|i[’']?d like to speak (?:to|with) you\b/i;
our $CALL = $opt{calls} ? 1 : 0;
if ($query =~ /^\s*#\s*(?:calls?|phone ?calls?)\s*$/i) { $CALL = 2; $query = join ' | ', @CALL_STRONG; delete $opt{forms} }
our (%CALL_S, %CALL_M);   # line id => how many strong / weaker signs of a call it has
# Videos that are phone calls all through: a channels.json entry with "calls": true (real calls to businesses), or a
# title that says so ("Michael's Best Phone Calls", "English Phone Conversation", "Cold Calling Leads Live").
our %CALL_V;
our $CALL_TITLE = qr/\b(?:phone calls?|on the phone|voicemails?|answering machine|telephone (?:conversation|calls?|english|expressions?)|phone (?:conversations?|english|phrases|etiquette)|cold call(?:s|ing)?|prank call(?:s|ing)?|answer(?:ing)? (?:the|his|her|your) phone|customer (?:service|support) (?:phone )?calls?|call customer support)\b/i;
sub call_sets {
  my $where = join ' AND ', @_;
  my @ce = grep { $_->{calls} } eval { load_channels("$BIN/channels.json") };
  my %cid = map { $_ => 1 } map { @{$_->{videos} || []} } @ce;
  my %ckey = map { $_->{key} => 1 } @ce;
  my $or = join ' OR ', (map { "lower(v.title) LIKE '%$_%'" } 'phone', 'voicemail', 'answering machine', 'cold call', 'prank call'),
    (%cid ? 'v.id IN (' . join(',', map { sql_quote($_) } sort keys %cid) . ')' : ()), (%ckey ? 'v.channel IN (' . join(',', map { sql_quote($_) } sort keys %ckey) . ')' : ());
  for (sql("SELECT v.k, v.id, v.channel, ifnull(v.title,'') FROM videos v LEFT JOIN channels c ON c.key = v.channel WHERE $where AND ($or);")) {
    my ($k, $id, $ch, $t) = @$_;
    $CALL_V{$k} = 1 if $cid{$id} || $ckey{$ch} || $t =~ $CALL_TITLE;
  }
  for ([\%CALL_S, \@CALL_STRONG], [\%CALL_M, \@CALL_MORE]) {
    my ($h, $list) = @$_;
    my @re = map { my $w = join '[^\p{L}\p{N}’\']+', map { s/'/[’']/gr } split ' ', lc; qr/(?<![\p{L}\p{N}])$w(?![\p{L}\p{N}])/i } @$list;
    my $fts = join ' OR ', map { my $f = lc; $f =~ s/[^a-z0-9]+/ /g; $f =~ s/^ +| +$//g; qq("$f") } @$list;
    for (sql("SELECT l.id, l.text FROM win JOIN lines l ON l.id = win.rowid JOIN videos v ON v.k = l.id / 100000
        LEFT JOIN channels c ON c.key = v.channel WHERE win MATCH '$fts' AND $where;")) {
      my ($id, $t) = @$_;
      $t =~ s/$CALL_NOT//g if $h == \%CALL_S;
      my $n = grep { $t =~ $_ } @re;   # (the match may be in the next line: that line has its own row)
      $h->{$id} = $n if $n;
    }
  }
}
# How phone-like a line is: 2 for each strong sign and 1 for each weaker one in it and the 4 lines on each side
# (2 more in a video that is calls all through).
sub call_value {
  my $lid = shift; my $k = int($lid / 100000); my $v = $CALL_V{$k} ? 2 : 0;
  for my $i ($lid - 4 .. $lid + 4) { $v += 2 * ($CALL_S{$i} // 0) + ($CALL_M{$i} // 0) if int($i / 100000) == $k }
  $v;
}
sub on_call {
  my $lid = shift; my $k = int($lid / 100000); my ($s, $m) = (0, 0);
  return 1 if $CALL_V{$k};
  for my $i ($lid - 6 .. $lid + 6) {
    next unless int($i / 100000) == $k;
    $s += $CALL_S{$i} // 0; $m += $CALL_M{$i} // 0 if abs($i - $lid) <= 3;
  }
  $s || $m >= 2;
}

# Number talk (his wish, Dec 3: "a search for people talking numbers, so I can find it when teaching numbers and
# number talk"): #numbers finds all of it, #prices #age #time #years #big #count #phone one kind (the page's 🔢 list).
# Each kind is phrases that come with a number; a line counts only when a number is said near the phrase (a digit,
# or a number word: "twenty bucks", "I'm 30 years old", "at 7:30", "back in 1998", "3 million").
our %NUMTALK = (
  prices => 'dollar* | bucks | cents | how much is | how much was | how much does | how much did | how much are | how much do | it costs | it cost | costs | the price | paid | pay you | a grand',
  age    => 'years old | year old | how old | turned | turning | turn | my birthday | age of | at age',
  time   => 'o clock | what time | half past | quarter past | quarter to | a m | p m | minutes | hours | at night | in the morning | tonight at',
  years  => 'in 19* | in 20* | since 19* | since 20* | born in | years ago | year ago | class of | the year | january | february | april | june | july | august | september | october | november | december',
  big    => 'hundred* | thousand* | million* | billion* | percent | per cent | dozen*',
  count  => 'how many | times a day | times a week | times a month | times a year | number one | number two | count to | out of 10 | out of ten | on a scale',
  phone  => 'phone number | my number | your number | his number | her number | call me at | area code | zip code | room number | flight number | extension | address is',
);
our $NUM;
# On the page the numbers themselves are marked too (digits: $20, 7:30, 1990s, 5th; number words).
our @NUM_HL = ('\$?\d(?:[\d,.:]*\d)?(?:st|nd|rd|th|s)?%?',
  '(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?',
  '(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|hundreds?|thousands?|millions?|billions?|dozens?)');
if ($query =~ /^\s*#\s*([a-z]+)\s*$/i) {
  $NUM = lc $1;
  $NUM = 'numbers' if $NUM eq 'number';
  die "Number talk: #numbers, #many (lots of numbers), #long (long numbers), or one kind: " . join(' ', map { "#$_" } sort keys %NUMTALK) . "\n"
    unless $NUM eq 'numbers' || $NUM eq 'many' || $NUM eq 'long' || $NUMTALK{$NUM};
  # All of them at once: each kind's clearest phrases (the very common ones, minutes, paid, turned, stay in their own
  # kind: with them it took 34 s and still missed the newest videos).
  $query = $NUM =~ /^(many|long)$/ ? q(hundred*) : $NUM eq q(numbers) ? 'dollar* | bucks | cents | how much is | how much was | how much does | how much did | years old | year old | how old | o clock | what time | half past | quarter past | quarter to | a m | p m | in 19* | since 19* | born in | years ago | hundred* | thousand* | million* | billion* | percent | how many | times a week | times a day | number one | number two | phone number | area code' : $NUMTALK{$NUM};
  delete $opt{forms};   # the kinds already list the forms they need
}
my %NUMWORD = map { $_ => 1 } qw(two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred hundreds thousand
  thousands million millions billion billions trillion dozen dozens);
my %NUMUNIT = map { $_ => 1 } qw(dollar dollars buck cent year years hundred thousand million billion o percent minute
  minutes hour hours day days week weeks month months time times more);
# A number said within a few words of the match (tokens as line_tokens gives them: [token, …]).
sub near_number {
  my ($T, $from, $to) = @_;
  for my $i (max(0, $from - 6) .. min($#$T, $to + 6)) {
    my $t = $T->[$i][0];
    return 1 if $t =~ /^\d/ || $NUMWORD{$t} || ($t eq 'one' && $i < $#$T && $NUMUNIT{$T->[$i + 1][0]});
  }
  0;
}

# #many and #long (his wish, Dec 4, for a student: "a number talk, like dropping a bunch of numbers here and there and
# long numbers not just big … and long long ones too"): no phrases, every line with a number is a candidate. Each
# number gets a length = the pieces it takes to say it (its nonzero digits: 3 = 1, 25 = 2, 1,250 = 3, 1998 = 4,
# $12.99 = 4, 555-1234 = 7, 3,456,789 = 7; 100, 3 million, 1,000,000 = 1: big but not long; number words the same:
# "one thousand two hundred fifty" = 3). #many = clips where numbers keep coming (the line's numbers, and half of
# the lines' around it): most first; #long = the longest single number first.
our $DENSE = ($NUM // q()) =~ /^(?:many|long)$/ ? 1 : 0;   # (no phrases: the FTS query below is every number)
my %NVAL = map { $_ => 1 } qw(one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety);
my %NGROUP = map { $_ => 1 } qw(hundred hundreds thousand thousands million millions billion billions trillion
  trillions dozen dozens grand k);
my %UNIT = map { $_ => 1 } qw(one two three four five six seven eight nine);
my %TEEN = map { $_ => 1 } qw(ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen);
my %TENS = map { $_ => 1 } qw(twenty thirty forty fifty sixty seventy eighty ninety);
# The tokens of a line with where each one is in it (the same tokens as tokens() gives), to see what is between them.
sub tok_pos {
  my $t = lc(shift // '');
  my $re = qr/[a-z0-9]+/;
  if ($t =~ /[^\x00-\x7f]/) { $t = Unicode::Normalize::NFD($t); $t =~ s/\p{Mn}+//g; $re = qr/[\p{L}\p{N}\p{Co}]+/ }
  my @p; push @p, [$&, $-[0], $+[0]] while $t =~ /$re/g;
  ($t, \@p);
}
# The numbers said in a line: [first token, last token, length, digits].
sub numbers_in {
  my ($t, $P) = tok_pos(shift);
  my (@n, $cur);
  my $close = sub { if ($cur) { $cur->[2] = max(1, $cur->[2]); $cur->[5] = join(q( ), map { $P->[$_][0] } $cur->[0] .. $cur->[1]); push @n, $cur if $cur->[4]; $cur = undef } };
  for my $i (0 .. $#$P) {
    my ($w, $s) = @{$P->[$i]};
    my $sep = $i ? substr($t, $P->[$i - 1][2], $s - $P->[$i - 1][2]) : ' ';
    my $prev = $i ? $P->[$i - 1][0] : '';
    my $pp = $i > 1 ? $P->[$i - 2][0] : '';
    my $next = $i < $#$P ? $P->[$i + 1][0] : '';
    my $words = $cur && $sep =~ /^[\s-]+$/;
    if ($w =~ /^(\d+)[a-z]*$/) {
      my $d = $1;
      my $nz = () = $d =~ /[1-9]/g;
      # one number goes on: 1,250 · 12.99 · 7:30 · 555-1234 (a phone number); else a new one
      my $on = $cur && $prev =~ /^\d+$/ && ($sep eq ',' && length $d == 3 || $sep eq '.' || $sep eq ':'
        || $sep eq '-' && length($prev) == 3 && length($d) >= 3);
      $close->() unless $on;
      $cur //= [$i, $i, 0, 0, 0];
      $cur->[1] = $i; $cur->[2] += $nz; $cur->[3] += length $d; $cur->[4] = 1;
    } elsif ($NVAL{$w}) {
      # number words go on: twenty-five, two hundred (and) fifty, two point five, nineteen ninety-eight, twenty twenty
      my $on = $words && ($TENS{$prev} && $UNIT{$w} || $NGROUP{$prev} || $TEEN{$prev} && $TENS{$w} || $TENS{$prev} && $TENS{$w}
        || ($prev eq 'and' || $prev eq 'point') && ($NGROUP{$pp} || $NVAL{$pp} || $pp =~ /^\d/));
      $close->() unless $on;
      $cur //= [$i, $i, 0, 0, 0];
      $cur->[1] = $i; $cur->[2]++; $cur->[3]++;
      # "one" alone ("one of them") is no number; "one hundred", "twenty-one" are
      $cur->[4] = 1 if $w ne 'one' || $on || $NGROUP{$next} || ($NVAL{$next} && $next ne 'one');
    } elsif ($NGROUP{$w}) {
      # hundred, thousand, million… only after a number (3 million, two hundred, a thousand)
      if ($words && ($NVAL{$prev} || $prev =~ /^\d/ || $NGROUP{$prev} || $prev eq 'a') && ($w ne 'k' || $prev =~ /^\d/)) { $cur->[1] = $i; $cur->[4] = 1 }
      else { $close->() }
    } elsif ($cur && ($w eq 'and' || $w eq 'point') && ($NVAL{$next} || $next =~ /^\d/)) {
      next;   # two hundred and fifty, two point five
    } elsif ($w eq 'a' && $NGROUP{$next} && $next ne 'k') {
      $close->(); $cur = [$i, $i, 0, 0, 0];   # a hundred, a million
    } else { $close->() }
  }
  $close->();
  @n;
}
my %NUMLINE;   # each line's numbers, once
my %WORDVAL; @WORDVAL{qw(one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen
  seventeen eighteen nineteen twenty)} = 1 .. 20;
@WORDVAL{qw(thirty forty fifty sixty seventy eighty ninety)} = map { $_ * 10 } 3 .. 9;
sub line_numbers {
  my ($id, $text, $ms) = @_;
  $NUMLINE{$id} //= do {
    # Counting (1 2 3 4 5, three, four) and a number said again count once: they aren't number talk.
    my (%said, $pv, @n);
    for my $x (numbers_in($text)) {
      (my $d = $x->[5]) =~ s/ //g;   # (17,771 = 17771)
      my $v = $d =~ /^\d+$/ ? $d : $WORDVAL{$x->[5]};
      my $dull = $said{$x->[5]}++ || (defined $v && defined $pv && abs($v - $pv) == 1);
      $pv = $v;
      push @n, $x unless $dull;
    }
    {n => \@n, count => scalar @n, total => (List::Util::sum(map { $_->[2] } @n) // 0), max => (max(map { $_->[2] } @n) // 0),
      ms => $ms || 0, junk => ($text // '') =~ /\d:\d\d[.,]\d\d\d/ ? 1 : 0};   # (a subtitle file's timings in a song's lyrics: 0:02:54.446)
  };
}
# #long: a number of 3+ pieces (1,250 · 1998 · $33.17 · 555-1234), the longest first; #many: numbers keep coming
# (this line's pieces 2+, with half of the lines' before and after 5+), the most first; a line over 12 s counts for
# less (a 26 s jumble of numbers in a game was first). [value, how rich (1-3)] or ().
sub dense_value {
  my $lid = shift;
  my $L = $NUMLINE{$lid};
  return () unless $L && $L->{count} && !$L->{junk};
  return $L->{max} >= 3 ? ($L->{max} * 10 + $L->{total}, min(3, $L->{max} / 3)) : () if $NUM eq 'long';
  my $around = ($lid % 100000 && $NUMLINE{$lid - 1} ? $NUMLINE{$lid - 1}{total} : 0) + ($NUMLINE{$lid + 1} ? $NUMLINE{$lid + 1}{total} : 0);
  my $value = ($L->{total} + 0.5 * $around) * min(1, 12000 / max($L->{ms}, 1));
  $L->{total} >= 2 && $value >= 5 ? ($value, min(3, $value / 5)) : ();
}
my $page = ($opt{page} && $opt{page}[-1] =~ /^\d+$/) ? max(1, $opt{page}[-1]) : 1;

# ---- the query ------------------------------------------------------------------------------------------------

# A phrase = [[word, is prefix, glued, forms], …]: glued = a piece of the same typed word as the one before ("didn't"
# is "didn" "t"), nothing may come between them; forms = with --forms, the forms of the word that the index has.
# An alternative = {phrases => [...], near => N or undef, changed => said another way (did not for didn't)}.
sub phrase_tokens {
  my @t;
  for my $w (split ' ', shift) {
    my $pre = $w =~ s/\*+$//;
    my @x = tokens($w);
    push @t, map { [$x[$_], 0, $_ > 0 ? 1 : 0] } 0 .. $#x;
    $t[-1][1] = 1 if $pre && @x;
  }
  \@t;
}
my @alts;
for my $alt (split /\s*\|\s*|\s+OR\s+/, $query) {
  my @parts = split /\s*~(\d*)\s*/, $alt;
  my (@ph, $near);
  while (@parts) {
    my $p = phrase_tokens(shift @parts);
    push @ph, $p if @$p;
    if (@parts) { my $n = shift @parts; $near = max($near // 0, length $n ? $n : 10) }
  }
  next unless @ph;
  push @alts, {phrases => \@ph, near => (@ph > 1 ? $near // 10 : undef)};
}
die "Nothing to search in \"$query\".\n" unless @alts;

# --forms: up to 2 words may come between the searched words ("shake his hand"); never inside a contraction.
my $GAP = $opt{forms} ? 2 : 0;
my %GLUE = map { $_ => 1 } qw(t s m re ll ve d);
if ($opt{forms}) {
  # Each phrase said every way (didn't = did not = didnt; a phrase with a tire* word stays as typed), then every
  # word's forms, kept to the ones the index has (WordForms.pm).
  my $variants = sub {
    my $p = shift;
    return [$p, 0] if grep { $_->[1] } @$p;
    map { my ($t, $changed) = @$_; $changed ? [[map { [$t->[$_], 0, ($_ > 0 && $GLUE{$t->[$_]}) ? 1 : 0] } 0 .. $#$t], 1] : [$p, 0] }
      phrase_variants([map { $_->[0] } @$p]);
  };
  my @expanded;
  for my $a (@alts) {
    my @combos = ([[], 0]);   # a ~ b: every way of saying a with every way of saying b (at most 24)
    for my $p (@{$a->{phrases}}) {
      my @vs = $variants->($p);
      @combos = map { my $c = $_; map { [[@{$c->[0]}, $_->[0]], $c->[1] || $_->[1]] } @vs } @combos;
      splice @combos, 24 if @combos > 24;
    }
    push @expanded, map { {phrases => $_->[0], near => $a->{near}, changed => $_->[1]} } @combos;
  }
  my %cand;
  for my $a (@expanded) { for my $p (@{$a->{phrases}}) { $cand{$_} = 1 for map { $_->[1] ? () : word_forms($_->[0]) } @$p } }
  my %have = %cand ? map { $_->[0] => $_->[1] } sql("CREATE VIRTUAL TABLE temp.vocab USING fts5vocab(main, 'win', 'row'); "
    . 'SELECT term, doc FROM temp.vocab WHERE term IN (' . join(',', map { sql_quote($_) } sort keys %cand) . ');') : ();
  for my $a (@expanded) { for my $p (@{$a->{phrases}}) { for my $s (grep { !$_->[1] } @$p) { $s->[3] = {map { $_ => 1 } word_forms($s->[0], \%have)} } } }
  # Words between only between two words that carry meaning ("shake his hand", not "I … am"): next to a little word
  # the phrase stays together.
  for my $a (@expanded) { for my $p (@{$a->{phrases}}) { for my $j (1 .. $#$p) { $p->[$j][2] = 1 if little_word($p->[$j][0]) || little_word($p->[$j - 1][0]) } } }
  @alts = @expanded;
}

# FTS5 can't put a prefix word in the middle of a phrase: such a phrase is split, and the exact check below decides.
sub fts_parts {
  my (@parts, @cur);
  for my $x (@{shift()}) { push @cur, $x; if ($x->[1]) { push @parts, [@cur]; @cur = () } }
  push @parts, [@cur] if @cur;
  map { my $p = $_; '"' . join(' ', map { $_->[0] } @$p) . '"' . ($p->[-1][1] ? '*' : '') } @parts;
}
# --forms: each word as any of its forms. For each way of choosing the forms (when there aren't too many), the words
# that stay together are one FTS phrase, and the phrases are NEAR each other (words between); else every word, any
# form, anywhere in the two lines. The exact check below decides the order and the gaps.
my $budget = 400;
sub slot_terms { my $s = shift; $s->[1] ? [$s->[0], 1] : map { [$_, 0] } sort keys %{$s->[3] || {$s->[0] => 1}} }
sub fts_forms {
  my $q = shift;
  my @slots = map { @$_ } @{$q->{phrases}};
  my @f = map { [slot_terms($_)] } @slots;
  my $n = product(map { scalar @$_ } @f);
  if (!$q->{near} && $n <= 64 && $n <= $budget) {
    $budget -= $n;
    my @combos = ([]);
    for my $x (@f) { @combos = map { my $c = $_; map { [@$c, $_] } @$x } @combos }
    # (a word* start ends its FTS phrase: FTS5 takes * only at a phrase's end)
    my @groups = ([0]); for my $j (1 .. $#slots) { $slots[$j][2] && !$slots[$j - 1][1] ? push @{$groups[-1]}, $j : push @groups, [$j] }
    return '(' . join(' OR ', map {
      my $c = $_;
      my @ph = map { my $g = $_; '"' . join(' ', map { $c->[$_][0] } @$g) . '"' . ($c->[$g->[-1]][1] ? '*' : '') } @groups;
      @ph == 1 ? $ph[0] : 'NEAR(' . join(' ', @ph) . ', ' . ($GAP * $#ph) . ')';
    } @combos) . ')';
  }
  '(' . join(' AND ', map { '(' . join(' OR ', map { '"' . $_->[0] . '"' . ($_->[1] ? '*' : '') } @$_) . ')' } @f) . ')';
}
my $fts = join ' OR ', map {
  my $q = $_;
  if ($opt{forms}) { fts_forms($q) }
  elsif (!$q->{near}) { '(' . join(' AND ', fts_parts($q->{phrases}[0])) . ')' }
  else {
    my $extra = 0; $extra += @$_ for @{$q->{phrases}};
    'NEAR(' . join(' ', map { fts_parts($_) } @{$q->{phrases}}) . ', ' . ($q->{near} + $extra) . ')';
  }
} @alts;
my $shown = join ' | ', map { my $q = $_; join($q->{near} ? " ~$q->{near} " : ' ', map { join ' ', map { $_->[0] . ($_->[1] ? '*' : '') } @$_ } @{$q->{phrases}}) } @alts;
$shown = "#$NUM" if $NUM;   # what he searched (it goes with a like, and in picks.json)
$shown = q(#calls) if $CALL == 2;
# #many / #long: every line with a number in it or the next line (digits, and number words that can't be anything else)
$fts = join ' OR ', (map { qq("$_"*) } 1 .. 9), (map { qq("$_"*) } qw(twenty thirty forty fifty sixty seventy eighty
  ninety hundred thousand million billion)), map { qq("$_") } qw(eleven twelve thirteen fourteen fifteen sixteen
  seventeen eighteen nineteen) if $DENSE;

# ---- candidates -----------------------------------------------------------------------------------------------

my @where = ("v.status='done'");
push @where, "v.kind IN ('human','lyrics')" if $opt{human};   # exact words: uploaded captions, or a song's lyrics
push @where, "(v.embed IS NULL OR v.embed=1)", "(v.alive IS NULL OR v.alive=200)" unless $opt{all};
my $chan = sub {
  my @n = map { my $x = lc; $x =~ s/'/''/g; $x =~ s/[%_]//g; $x } grep { length } map { split /\s*,\s*/ } @_;
  join ' OR ', map { "lower(ifnull(c.name,'')) LIKE '%$_%' OR lower(ifnull(c.handle,'')) LIKE '%$_%' OR v.channel LIKE '%$_%'" } @n;
};
push @where, '(' . $chan->(@{$opt{channel}}) . ')' if $opt{channel} && $chan->(@{$opt{channel}});
push @where, 'NOT (' . $chan->(@{$opt{not}}) . ')' if $opt{not} && $chan->(@{$opt{not}});
if ($opt{show}) {
  my @s = map { my $x = lc; $x =~ s/[-_]+/ /g; $x =~ s/'/''/g; $x =~ s/[%]//g; $x } grep { length } map { split /\s*,\s*/ } @{$opt{show}};
  push @where, '(' . join(' OR ', map { "lower(ifnull(c.show,'')) LIKE '%$_%'" } @s) . ')' if @s;
}
(my $ftsq = $fts) =~ s/'/''/g;
my $COLS = <<"SQL";
SELECT l.id, l.s, l.e, l.text, ifnull(l.w,''), ifnull(n.text,''), ifnull(n.e,''), ifnull(n.w,''), ifnull(n.s,''),
  v.k, v.id, ifnull(v.title,''), ifnull(v.views,0), ifnull(v.kind,''), ifnull(v.alive,''), ifnull(v.checked_at,0),
  v.channel, ifnull(c.name, v.channel), ifnull(v.dur, 0)
SQL
my $JOINS = "JOIN videos v ON v.k = l.id / 100000 LEFT JOIN channels c ON c.key = v.channel LEFT JOIN lines n ON n.id = l.id + 1";
my @rows;
call_sets(@where) if $CALL;
if ($DENSE) {
  # #many / #long: first only the text of the lines with a number in them (moving all 100,000 whole rows took 7 s),
  # then the whole rows of the ones that are number talk.
  my $own = join ' OR ', "l.text GLOB '*[0-9]*'", map { "l.text LIKE '%$_%'" } qw(twenty thirty forty fifty sixty
    seventy eighty ninety hundred thousand million billion teen eleven twelve);
  line_numbers(@$_) for sql("SELECT l.id, l.text, l.e - l.s FROM win JOIN lines l ON l.id = win.rowid JOIN videos v ON v.k = l.id / 100000
    LEFT JOIN channels c ON c.key = v.channel WHERE win MATCH '$ftsq' AND @{[join ' AND ', @where]} AND ($own);");
  my @ids = sort { $a <=> $b } grep { dense_value($_) } keys %NUMLINE;
  while (my @part = splice @ids, 0, 5000) { push @rows, sql("$COLS FROM lines l $JOINS WHERE l.id IN (" . join(',', @part) . ");") }
} elsif ($CALL == 2) {
  # #calls: the lines with a strong sign of a call (call_sets found them, and left out "Can I speak to you?")
  my @ids = sort { $a <=> $b } keys %CALL_S;
  while (my @part = splice @ids, 0, 5000) { push @rows, sql("$COLS FROM lines l $JOINS WHERE l.id IN (" . join(',', @part) . ");") }
} else {
  @rows = sql("$COLS FROM win JOIN lines l ON l.id = win.rowid $JOINS
WHERE win MATCH '$ftsq' AND @{[join ' AND ', @where]}\nLIMIT 50000;");
}
my ($indexed) = map { $_->[0] } sql("SELECT count(*) FROM videos WHERE status='done';");

# ---- exact matches --------------------------------------------------------------------------------------------

my %TOK;   # a line's tokens, once (it is also the next line of the row before it)
sub line_tokens {   # [token, word number] for each token of a line
  my ($text, $id) = @_;
  return @{$TOK{$id}} if defined $id && $TOK{$id};
  my @t; my $wi = 0;
  for my $w (split ' ', $text) { push @t, [$_, $wi] for tokens($w); $wi++ }
  $TOK{$id} = \@t if defined $id;
  @t;
}
# A phrase in the tokens: [first, last, words between, another form]. Up to $gap words may come between its words
# (not between glued pieces); a word matches as typed, as one of its forms (--forms) or, with *, by its start.
my %SETS;   # each phrase's words as sets of the tokens they match (undef: a word* start)
sub occurrences {
  my ($T, $p, $gap) = @_;
  $gap //= 0;
  my $set = $SETS{$p} //= [map { $_->[1] ? undef : ($_->[3] || {$_->[0] => 1}) } @$p];
  my @o;
  POS: for my $i (0 .. $#$T) {
    my $t = $T->[$i][0];
    next unless $set->[0] ? $set->[0]{$t} : index($t, $p->[0][0]) == 0;
    my ($at, $gaps, $oth) = ($i, 0, $set->[0] && $t ne $p->[0][0]);
    for my $j (1 .. $#$p) {
      my $last = $at + 1 + ($p->[$j][2] ? 0 : $gap); $last = $#$T if $last > $#$T;
      my $k;
      for my $x ($at + 1 .. $last) {
        my $u = $T->[$x][0];
        if ($set->[$j] ? $set->[$j]{$u} : index($u, $p->[$j][0]) == 0) { $k = $x; last }
      }
      next POS unless defined $k;
      $gaps += $k - $at - 1; $oth ||= $set->[$j] && $T->[$k][0] ne $p->[$j][0]; $at = $k;
    }
    push @o, [$i, $at, $gaps, $oth ? 1 : 0];
  }
  @o;
}
# Each match as [first token, last token, tier] in the line and the next one; only matches that start in the line
# count (the next line's own row finds the ones that start there). Tier (--forms): 0 = as typed, 1 = with words
# between, 2 = another form or another way of saying it (did not for didn't), 3 = both.
sub matches {
  my ($T, $n0) = @_;
  my @m;
  # A phrase can only be there if its first word is (many "a | b | …" phrases, as in number talk: most are skipped).
  my %has; $has{$_->[0]} = 1 for @$T;
  for my $alt (@alts) {
    my $w0 = $alt->{phrases}[0][0];
    next unless $w0->[1] || ($w0->[3] ? grep { $has{$_} } keys %{$w0->[3]} : $has{$w0->[0]});
    my @occ = map { [occurrences($T, $_, $alt->{near} ? 0 : $GAP)] } @{$alt->{phrases}};
    if (!$alt->{near}) { push @m, map { [$_->[0], $_->[1], ($alt->{changed} || $_->[3] ? 2 : 0) + ($_->[2] ? 1 : 0)] } @{$occ[0]}; next }
    next if grep { !@$_ } @occ;
    for my $o (@{$occ[0]}) {
      my @pick = ($o);
      for my $k (1 .. $#occ) {
        my ($best) = sort { abs($a->[0] - $o->[0]) <=> abs($b->[0] - $o->[0]) }
          grep { $_->[1] < $o->[0] || $_->[0] > $o->[1] } @{$occ[$k]};
        unless ($best) { @pick = (); last }
        push @pick, $best;
      }
      next unless @pick;
      my @s = sort { $a->[0] <=> $b->[0] } @pick;
      my $between = $s[-1][0] - max(map { $_->[1] } @s[0 .. $#s - 1]) - 1;
      push @m, [min(map { $_->[0] } @s), max(map { $_->[1] } @s), ($alt->{changed} || grep { $_->[3] } @pick) ? 2 : 0]
        if $between <= $alt->{near};
    }
  }
  my %seen;
  grep { $_->[0] < $n0 && !$seen{"$_->[0]"}++ } sort { $a->[0] <=> $b->[0] || $a->[2] <=> $b->[2] } @m;
}

# Clips he marked on the page (site.pl): 🙈 hidden ones never come back; ♥ liked and ★ super-liked ones come first.
my %hide = map { $_->[0] => 1 } eval { sql("SELECT lid FROM marks WHERE kind='hide';") };
my %keep = map { $_->[0] => 1 } eval { sql("SELECT lid FROM marks WHERE kind IN ('keep','super');") };
my %super = map { $_->[0] => 1 } eval { sql("SELECT lid FROM marks WHERE kind='super';") };
# 0 = ★ super liked, 1 = ♥ liked, 2 = the rest (his wish, Nov 24: super likes before the others of that search).
sub mark_rank { my $lid = shift; $super{$lid} ? 0 : $keep{$lid} ? 1 : 2 }
# Channels in each round go by how useful they have been to him (his likes; channel_scores in CaptionIndex.pm,
# Nov 29): a channel whose clips he likes often takes its turn first. "rank": "clear" in channels.json gives a
# channel a high start (Sydney Serena, his words: "she says words clearly and repeats them sometimes"); "low" (Good
# Mythical Morning, "hard to understand most of the times") puts its clips after all the others.
my @chlist = eval { load_channels("$BIN/channels.json") };
my %crank = map { $_->{key} => (($_->{rank} // '') eq 'low' ? 2 : 1) } @chlist;
sub crank { $crank{$_[0] // ''} // 1 }
my ($cscore) = channel_scores(@chlist);
# His likes also say short lines are liked more (Nov 29: 1-4 words 22% of the clips he played, 5-8 words 19%, longer
# 11%), so a channel's turn uses its best line: the chance he likes it = the channel's share x this.
sub line_factor { my $n = shift // 8; $n <= 4 ? 1.3 : $n <= 8 ? 1.1 : 0.65 }
# Who the clips are for (--for; the page's "For:", his wish, Nov 29: "so the search prioritizes certain videos"):
# their channels, genre and songs count 3x / 3x / 2x, a beginner's (level a1) channels 2.5x and easy lines more.
my $for;
if ($opt{for} && length $opt{for}[-1]) {
  ($for) = grep { lc $_->{name} eq lc $opt{for}[-1] } load_profiles();
  die "No profile \"$opt{for}[-1]\" (profiles.json in the data folder)\n" unless $for;
}
my %boost;
if ($for) {
  my %ch = map { $_ => 1 } @{$for->{channels} || []};
  my %genre = map { $_ => 1 } @{$for->{genre} || []};
  for my $c (@chlist) {
    my $b = 1;
    $b *= 3 if $ch{$c->{key}} || ($c->{genre} && $genre{$c->{genre}});
    $b *= 2 if $for->{songs} && $c->{song};
    $b *= 2.5 if ($for->{level} // '') eq 'a1' && ($c->{level} // '') eq 'a1';
    $boost{$c->{key}} = $b if $b != 1;
  }
}
my $A1 = $for && ($for->{level} // '') eq 'a1';
my %easy = $A1 ? easy_words() : ();
my %qword = map { $_ => 1 } tokens($query);
# Very simple English (A1): the 1,200 words most common in the index count as easy (cat, milk, pizza, sing are in;
# allowed, character, personal are not), kept a week in easy-words.txt in the data folder.
sub easy_words {
  my $f = data_dir() . '/easy-words.txt';
  unless (-e $f && -M $f < 7) {
    my @w = map { $_->[0] } sql("CREATE VIRTUAL TABLE temp.vocab USING fts5vocab(main, 'win', 'row'); SELECT term FROM temp.vocab ORDER BY doc DESC LIMIT 1200;");
    if (@w > 500 && open my $h, '>:encoding(UTF-8)', "$f.$$") { print $h join(' ', @w), "\n"; close $h; rename "$f.$$", $f }
    return map { $_ => 1 } @w if @w;
  }
  map { $_ => 1 } split ' ', slurp($f);
}
# (#many / #long: a channel's turn goes by how much number talk its best clip has, not by short lines)
sub expect { my $v = shift; ($cscore->{$v->{ckey}} ? $cscore->{$v->{ckey}}{rate} : 0.2) * (($DENSE || $CALL == 2) ? $v->{best}{rich} : line_factor($v->{best}{words})) * ($boost{$v->{ckey}} // 1) * ($v->{best}{ease} // 1) }
my %video;
for my $r (@rows) {
  my ($lid, $s, $e, $text, $w, $ntext, $ne, $nw, $ns, $k, $vid, $title, $views, $kind, $alive, $checked, $ckey, $cname, $dur) = @$r;
  next if $hide{$lid};
  next if $CALL && !on_call($lid);   # 📞 only lines in a phone call
  my @t1 = line_tokens($text, $lid);
  my @t2 = map { [$_->[0], $_->[1], 1] } line_tokens($ntext, $lid + 1);
  my @T = ((map { [@$_, 0] } @t1), @t2);
  my @found;
  if ($DENSE) {
    my ($value, $rich) = dense_value($lid) or next;
    my $L = $NUMLINE{$lid};
    @found = ([$L->{n}[0][0], $L->{n}[-1][1], 0, $value, $rich]);
  } else { @found = matches(\@T, scalar @t1) }
  for my $m (@found) {
    next if $NUM && !$DENSE && !near_number(\@T, $m->[0], $m->[1]);
    my $spans = $T[$m->[1]][2];
    my $words = scalar(() = $text =~ /\S+/g);
    # Short lines first; short scene clips before long compilations (they repeat the same scenes and are harder to
    # watch): up to 10 minutes +0, up to 30 minutes +3, longer +6. (#many / #long: the most number talk first.)
    my $score = ($DENSE ? -10 * $m->[3] : $words + ($spans ? 4 : 0)) + ($kind eq 'auto' ? 1 : 0) + ($dur > 1800 ? 6 : $dur > 600 ? 3 : 0)
      - ($CALL == 2 ? 10 * call_value($lid) : $CALL ? call_value($lid) : 0);   # 📞 the most phone-like first
    # For a beginner: a line with words outside the easy ones (the searched words don't count), long or fast, later.
    my $ease;
    if ($A1) {
      my @w = map { $_->[0] } ($spans ? @T : @t1);
      my $hard = grep { !$easy{$_} && !$qword{$_} && !/^\d+$/ } @w;
      my $ms = (($spans && $ne ne '' ? $ne : $e) - $s);
      my $fast = @w * 60000 / max($ms, 500) > 200;
      $score += 3 * $hard + ($fast ? 2 : 0);
      $ease = 1 / (1 + 0.6 * $hard + ($fast ? 0.3 : 0) + 0.08 * max(0, @w - 6));
    }
    # The words' own times, where the captions have them: first word's start to the next word's start.
    my ($ws, $we);
    my @off1 = split ' ', $w; my @off2 = split ' ', $nw;
    my ($fw, $lw) = ($T[$m->[0]][1], $T[$m->[1]]);
    if (@off1 && defined $off1[$fw]) {
      $ws = $s + $off1[$fw];
      if (!$lw->[2]) { $we = defined $off1[$lw->[1] + 1] ? $s + $off1[$lw->[1] + 1] : $e }
      elsif (@off2 && $ns ne '') { $we = defined $off2[$lw->[1] + 1] ? $ns + $off2[$lw->[1] + 1] : $ne }
    }
    # The words around the match, to know the same scene in another video (a compilation and its own clip).
    my $tok = sub { join ' ', map { $T[$_][0] } @_ };
    my $mt = $tok->($m->[0] .. $m->[1]);
    my @keys;
    push @keys, 'b ' . $tok->(max(0, $m->[0] - 4) .. $m->[0] - 1) . " | $mt" if $m->[0] >= 3;
    push @keys, "a $mt | " . $tok->($m->[1] + 1 .. min($#T, $m->[1] + 4)) if $#T - $m->[1] >= 3;
    my $x = {lid => $lid, s => $s, e => ($spans && $ne ne '' ? $ne : $e), ws => $ws, we => $we, spans => $spans,
      score => $score, words => $words, ease => $ease, tier => $m->[2] // 0, keys => \@keys, rich => ($CALL == 2 ? max(0.2, min(3, call_value($lid) / 5)) : $m->[4])};
    my $v = $video{$vid} //= {id => $vid, k => $k, title => $title, views => $views, kind => $kind, alive => $alive,
      checked => $checked, ckey => $ckey, cname => $cname, m => []};
    push @{$v->{m}}, $x;
  }
}
my @videos = grep { @{$_->{m}} } values %video;
for my $v (@videos) {
  my @m = sort { $a->{tier} <=> $b->{tier} || $a->{score} <=> $b->{score} || $a->{lid} <=> $b->{lid} } @{$v->{m}};
  $v->{best} = $m[0]; $v->{more} = $#m; $v->{n} = @m;
}
my $total = 0; $total += $_->{n} for @videos;
my $nvideos = @videos;
# The same scene is often in a compilation and in its own clip (or in two compilations): it is shown once, from the
# video with human captions if there is one, and the others are named under it ("same scene also in …").
my %scene;
# (A scene he liked stays as the clip he liked, not its copy in another video.)
for my $v (sort { mark_rank($a->{best}{lid}) <=> mark_rank($b->{best}{lid}) || $a->{best}{tier} <=> $b->{best}{tier} || ($b->{kind} eq 'human') <=> ($a->{kind} eq 'human') || $a->{best}{score} <=> $b->{best}{score}
    || $b->{views} <=> $a->{views} || $a->{id} cmp $b->{id} } @videos) {
  my $rep = first { defined } map { $scene{$_} } @{$v->{best}{keys}};
  if ($rep) { push @{$rep->{same}}, $v; $v->{dup} = 1 } else { $rep = $v }
  $scene{$_} //= $rep for @{$v->{best}{keys}};
}
@videos = grep { !$_->{dup} } @videos;
# Channels in turn (the one with the best line first), each channel's videos best line first.
my %by;
push @{$by{$_->{ckey}}}, $_ for @videos;
for (values %by) { @$_ = sort { $a->{best}{tier} <=> $b->{best}{tier} || $a->{best}{score} <=> $b->{best}{score} || $b->{views} <=> $a->{views} || $a->{id} cmp $b->{id} } @$_ }
my %exp = map { $_ => expect($by{$_}[0]) } keys %by;
my @order = sort { crank($a) <=> crank($b) || $by{$a}[0]{best}{tier} <=> $by{$b}[0]{best}{tier} || $exp{$b} <=> $exp{$a} || $by{$a}[0]{best}{score} <=> $by{$b}[0]{best}{score} || @{$by{$b}} <=> @{$by{$a}} || $a cmp $b } keys %by;
my @list;
while (grep { @{$by{$_}} } @order) { for (@order) { push @list, shift @{$by{$_}} if @{$by{$_}} } }
# Clips he super-liked (★ on the page) come first, then the ones he liked (♥), then the rest; within each, the phrase
# as typed, then with words between, then other forms (--forms), each in the same order; "low" channels' clips
# (not liked) after all of those.
my $low = sub { my $v = $list[shift]; mark_rank($v->{best}{lid}) == 2 && crank($v->{ckey}) == 2 ? 1 : 0 };
my @ix = sort { mark_rank($list[$a]{best}{lid}) <=> mark_rank($list[$b]{best}{lid}) || $low->($a) <=> $low->($b) || $list[$a]{best}{tier} <=> $list[$b]{best}{tier} || $a <=> $b } 0 .. $#list;
@list = @list[@ix];
my $count = @list;
# --skip: the lines the page already shows. The order moves while he goes through the results (a 🙈, a like, clips
# watched, new videos), so "--page 2" skipped clips he never saw and showed others twice (Dec 22).
if ($opt{skip}) { my %skip = map { $_ => 1 } map { split /,/ } @{$opt{skip}}; @list = grep { !$skip{$_->{best}{lid}} } @list }

my $from = ($page - 1) * $limit;
my @pagev = @list[$from .. min($from + $limit, scalar @list) - 1];
json_out() if $opt{json};
my $s = state_note();
printf "(index: %s videos%s; \"%s\": %d matches in %d videos%s from %d channels%s)\n", commas($indexed), $s, $shown,
  $total, $nvideos, ($nvideos > @videos ? sprintf(', %d scenes', scalar @videos) : ''), scalar keys %by,
  @list ? sprintf('; showing %d-%d', $from + 1, $from + @pagev) : '';
if (!@pagev) {
  print @list ? "No more results (there are " . @list . ").\n" : "No matches" . ($opt{human} ? ' with human captions' : '') . ".\n";
  exit;
}

# ---- context, online check, output ----------------------------------------------------------------------------

my %ctx;
my @ranges = map { my $bm = $_->{best}; my $base = $_->{k} * 100000; sprintf "id BETWEEN %d AND %d", max($base, $bm->{lid} - 2), $bm->{lid} + 2 + ($bm->{spans} ? 1 : 0) } @pagev;
$ctx{$_->[0]} = $_ for sql("SELECT id, s, e, text FROM lines WHERE " . join(' OR ', @ranges) . ";");

check_online(@pagev) unless $opt{'no-check'};

my $n = $from;
for my $v (@pagev) {
  my $bm = $v->{best};
  my $yt = "https://youtu.be/$v->{id}?t=" . int($bm->{s} / 1000);
  my @info = ($v->{kind} eq 'human' ? 'human captions' : $v->{kind} eq 'lyrics' ? 'song lyrics (lined up)' : 'auto captions');
  push @info, $v->{alive} eq '200' ? 'online' : $v->{alive} eq '404' ? 'GONE (404)' : $v->{alive} =~ /^40[13]$/ ? "private or no embed ($v->{alive})" : $v->{alive} ? "online check: $v->{alive}" : ()
    unless $opt{'no-check'} && !$v->{alive};
  push @info, ('', 'words between', 'another form', 'another form, words between')[$bm->{tier}] if $bm->{tier};
  push @info, "+$v->{more} more in this video" if $v->{more};
  my @same = @{$v->{same} || []};
  push @info, 'same scene also in ' . join(', ', map { $_->{id} } @same[0 .. min(2, $#same)]) . (@same > 3 ? ' +' . (@same - 3) : '') if @same;
  my $words = defined $bm->{ws} && defined $bm->{we} ? sprintf('; words %s-%s', fmt_sec($bm->{ws}), fmt_sec($bm->{we})) : '';
  printf "%d. %s · %s\n   %s   (%s, %s-%s%s)   %s\n", ++$n, $v->{cname}, $v->{title}, $yt, $v->{id}, fmt_sec($bm->{s}), fmt_sec($bm->{e}), $words, join(' · ', @info);
  my $base = $v->{k} * 100000;
  my $last = $bm->{lid} + ($bm->{spans} ? 1 : 0);
  for my $id (max($base, $bm->{lid} - 2) .. $last + 2) {
    my $l = $ctx{$id} or next;
    my $mark = $id >= $bm->{lid} && $id <= $last ? '>>' : ' ';
    printf "   %-2s %8s  %s\n", $mark, fmt_time($l->[1] / 1000), $l->[3];
  }
  print '   clip: ', clip_json($v, $bm, $base, $last), "\n" if $opt{clip};
}

# A clip entry for docs/real-video/words/<word>.json (its note still to write): the line (both lines when the
# phrase runs on), its exact start and end in seconds, and one line before and after for "With context".
sub clip_json {
  my ($v, $bm, $base, $last) = @_;
  my $J = JSON::PP->new->allow_nonref;
  my $sec = sub { 0 + sprintf('%.2f', $_[0] / 1000) };
  my $line = join ' ', map { $ctx{$_} ? $ctx{$_}[3] : () } $bm->{lid} .. $last;
  my @around = map { my $l = $ctx{$_}; $l ? [$sec->($l->[1]), $sec->($l->[2]), $l->[3]] : () }
    ($bm->{lid} > $base ? $bm->{lid} - 1 : ()), $last + 1;
  sprintf '{"v":%s,"s":%s,"e":%s,"line":%s,"note":"","around":%s}', $J->encode($v->{id}), $sec->($bm->{s}),
    $sec->($bm->{e}), $J->encode($line), $J->encode(\@around);
}
print "(more: --page " . ($page + 1) . ")\n" if @list > $from + @pagev;

sub commas { my $x = reverse int(shift // 0); $x =~ s/(\d{3})(?=\d)/$1,/g; scalar reverse $x }

# --json: the same results as data, for the private page on his PC (site.pl). Prints one JSON object and exits.
sub json_out {
  my %ctx2;
  if (@pagev) {
    my @r = map { my $bm = $_->{best}; my $base = $_->{k} * 100000; sprintf "id BETWEEN %d AND %d", max($base, $bm->{lid} - 2), $bm->{lid} + 3 + ($bm->{spans} ? 1 : 0) } @pagev;
    $ctx2{$_->[0]} = $_ for sql("SELECT id, s, e, text FROM lines WHERE " . join(' OR ', @r) . ";");
    %ctx = %ctx2;
    check_online(@pagev) unless $opt{'no-check'};
  }
  my $sec = sub { defined $_[0] && $_[0] ne '' ? 0 + sprintf('%.2f', $_[0] / 1000) : undef };
  # Each clip as the page shows it: his edited lines where he changed them, his own start / end where he moved them.
  my @views = clip_views(map { [$_->{best}{lid}, $_->{best}{lid} + ($_->{best}{spans} ? 1 : 0)] } @pagev);
  my $n = $from;
  my @res;
  for my $x (0 .. $#pagev) {
    my $v = $pagev[$x];
    my $bm = $v->{best};
    my $base = $v->{k} * 100000;
    my $last = $bm->{lid} + ($bm->{spans} ? 1 : 0);
    my @lines = map { my $l = $ctx2{$_}; $l ? {s => $sec->($l->[1]), e => $sec->($l->[2]), text => $l->[3],
      hit => ($_ >= $bm->{lid} && $_ <= $last ? JSON::PP::true : JSON::PP::false)} : () } max($base, $bm->{lid} - 2) .. $last + 2;
    my $cv = $views[$x];
    @lines = map { {s => $cv->{screens}[$_]{s}, e => $cv->{screens}[$_]{e}, text => $cv->{screens}[$_]{t},
      hit => $_ == $cv->{clip} ? JSON::PP::true : JSON::PP::false} } 0 .. $#{$cv->{screens}} if $cv && $cv->{edited};
    push @res, {n => ++$n, lid => 0 + $bm->{lid}, last => 0 + $last, channel => $v->{cname}, title => $v->{title}, id => $v->{id}, s => $sec->($bm->{s}),
      e => $sec->($bm->{e}), ws => $sec->($bm->{ws}), we => $sec->($bm->{we}), kind => $v->{kind},
      alive => ($v->{alive} eq '' ? undef : 0 + $v->{alive}), more => $v->{more},
      same => [map { $_->{id} } @{$v->{same} || []}], lines => \@lines,
      # 🙈 on the page hides this line and the same scene in the other videos; ⭐ = kept already
      scene => [0 + $bm->{lid}, map { 0 + $_->{best}{lid} } @{$v->{same} || []}],
      kept => ($keep{$bm->{lid}} ? JSON::PP::true : JSON::PP::false), super => ($super{$bm->{lid}} ? JSON::PP::true : JSON::PP::false),
      clip => ($cv ? {v => $cv->{v}, s => $cv->{s}, e => $cv->{e}, line => $cv->{line}, note => '', around => $cv->{around}}
        : JSON::PP->new->decode(clip_json($v, $bm, $base, $last)))};
    $res[-1]{tier} = 0 + $bm->{tier} if $bm->{tier};   # --forms: 1 words between, 2 another form, 3 both
    $res[-1]{timed} = JSON::PP::true if $cv && $cv->{timed};
    $res[-1]{edited} = JSON::PP::true if $cv && $cv->{edited};
  }
  # Clips he has already watched on the page: grayed there.
  if (@res) {
    my %seen = map { $_->[0] => 1 } eval { sql('SELECT lid FROM seen WHERE lid IN (' . join(',', map { $_->{lid} } @res) . ');') };
    $_->{seen} = JSON::PP::true for grep { $seen{$_->{lid}} } @res;
  }
  my $st = read_state();
  print JSON::PP->new->canonical->encode({indexed => 0 + $indexed, query => $shown, total => $total,
    ($opt{forms} ? (forms => JSON::PP::true) : ()), (($opt{forms} || $NUM || $CALL == 2) ? (hl => [($DENSE ? () : highlights()), ($NUM ? @NUM_HL : ())]) : ()),
    videos => $nvideos, scenes => scalar @videos, channels => scalar keys %by, from => $from, page => $page,
    limit => $limit, count => $count, more => (@list > $from + @pagev ? JSON::PP::true : JSON::PP::false),
    paused_until => ($st->{paused_until} // 0) > time ? $st->{paused_until} : undef,
    pause_reason => ($st->{paused_until} // 0) > time ? $st->{pause_reason} : undef, results => \@res}), "\n";
  exit;
}

# --forms: what the page marks in the lines (JavaScript regex sources, flags "giu"): each way of saying each phrase,
# each word as any of its forms, up to 2 words between them.
sub highlights {
  my ($L, $NL) = ('[\p{L}\p{N}]', '[^\p{L}\p{N}]');
  my $slot = sub { my $s = shift; $s->[1] ? "$s->[0]$L*" : '(?:' . join('|', sort { length $b <=> length $a || $a cmp $b } keys %{$s->[3] || {$s->[0] => 1}}) . ')' };
  my $join = sub {
    my ($p, $gap) = @_;
    join '', map { ($_ ? ($p->[$_][2] || !$gap ? "$NL+" : "$NL+(?:$L+$NL+){0,$gap}") : '') . $slot->($p->[$_]) } 0 .. $#$p;
  };
  my %seen;
  grep { !$seen{$_}++ } map { my $a = $_; $a->{near} ? map { $join->($_, 0) } @{$a->{phrases}} : $join->($a->{phrases}[0], $GAP) } @alts;
}

sub state_note {
  my $s = read_state();
  return '; collector paused until ' . localtime($s->{paused_until}) if ($s->{paused_until} // 0) > time;
  return '; still collecting' if ($s->{last_video_at} // 0) > time - 3 * 3600;
  '';
}

# YouTube oEmbed for the results shown (once every 3 days a video): 200 online, 404 gone, 401/403 private or not
# embeddable. The answer is kept in the index, so gone videos drop out of later searches.
sub check_online {
  my @v = grep { !($_->{alive} eq '200' && $_->{checked} > time - 3 * 86400) } @_;
  return unless @v;
  my @cmd = ('curl', '-s', '--parallel', '--parallel-max', '6', '--max-time', '10', '-w', '%{http_code} %{url}\n');
  push @cmd, '-o', 'NUL', "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D$_->{id}" for @v;
  open my $h, '-|', @cmd or return;
  my %code;
  while (<$h>) { $code{$2} = $1 if /^(\d{3}) .*?v%3D([\w-]{11})/ }
  close $h;
  my @upd;
  for my $v (@v) {
    my $c = $code{$v->{id}} or next;
    next if $c eq '000';
    $v->{alive} = $c;
    push @upd, sprintf("UPDATE videos SET alive=%d, checked_at=%d WHERE id=%s;", $c, time, sql_quote($v->{id}));
  }
  eval { sql(join "\n", 'BEGIN;', @upd, 'COMMIT;') } if @upd;
}

sub list_shows {   # one show can come from several channels
  printf "%-28s %8s %8s %8s %9s\n", 'show', 'videos', 'human', 'hours', 'to fetch';
  for (sql("SELECT c.show, sum(v.status='done'), sum(v.status='done' AND v.kind='human'), round(sum(CASE WHEN v.status='done' THEN v.dur END) / 3600.0, 1), sum(v.status='todo') FROM channels c LEFT JOIN videos v ON v.channel=c.key WHERE ifnull(c.show,'') <> '' GROUP BY c.show ORDER BY c.show;")) {
    printf "%-28s %8d %8d %8s %9d\n", $_->[0], $_->[1] || 0, $_->[2] || 0, $_->[3] || 0, $_->[4] || 0;
  }
  print "(search one of them with --show, e.g. --show breaking-bad)\n";
}
sub list_channels {
  printf "%-40s %8s %8s %8s\n", 'channel', 'videos', 'human', 'auto';
  for (sql("SELECT c.name, c.handle, sum(v.status='done'), sum(v.status='done' AND v.kind='human'), sum(v.status='done' AND v.kind='auto') FROM channels c LEFT JOIN videos v ON v.channel=c.key GROUP BY c.key ORDER BY c.rowid;")) {
    printf "%-40s %8d %8d %8d   %s\n", $_->[0], $_->[2] || 0, $_->[3] || 0, $_->[4] || 0, $_->[1];
  }
}
