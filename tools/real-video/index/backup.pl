#!/usr/bin/env perl
# A daily copy of the private caption index, against power cuts (his wish, Nov 29: blackouts half the day or more).
#
#   perl tools/real-video/index/backup.pl            a copy if the newest is older than 20 hours (what the task runs)
#   perl tools/real-video/index/backup.pl --now      a copy now
#   perl tools/real-video/index/backup.pl --list     the copies there are
#   perl tools/real-video/index/backup.pl --restore  put the newest good copy back (stop the collector and the page first)
#
# The "Caption index backup" task runs it every hour (and at logon), so a day with power cuts still gets its copy
# whenever the PC is on. Copies: ~/.cache/caption-index/backup/index-YYYY-MM-DD.db, the last 2 kept. SQLite's own
# .backup (safe while the collector writes), into a .tmp file first, then quick_check: only a good copy replaces an
# old one, and a broken index never pushes out the good copies. Like the index, never in the repo.
use strict; use warnings; use utf8;
our $BIN; BEGIN { ($BIN = __FILE__) =~ tr{\\}{/}; $BIN =~ s{/[^/]*$}{} or $BIN = '.'; unshift @INC, $BIN }
use CaptionIndex;
use File::Copy qw(copy move); use File::Path qw(make_path); use POSIX qw(strftime); use Fcntl qw(:flock);
binmode STDOUT, ':encoding(UTF-8)';
$| = 1;

my $KEEP = 2;
my $DIR = data_dir();
my $OUT = "$DIR/backup";
my $LOG = "$DIR/backup.log";
make_path($OUT);
my $arg = shift // '';

sub say_log {
  my $m = strftime('%m-%d %H:%M:%S  ', localtime) . shift;
  print "$m\n";
  if (open my $l, '>>:encoding(UTF-8)', $LOG) { print $l "$m\n" }
}
sub copies { sort { $b cmp $a } glob("$OUT/index-*.db") }   # newest first (the name is the date)
sub good {
  my $f = shift;
  my ($r) = eval { sql('PRAGMA quick_check;', $f) };
  return $r && $r->[0] eq 'ok';
}

if ($arg eq '--list') {
  my @c = copies();
  printf "%s  %4d MB  %s\n", $_ =~ s{.*/}{}r, (-s $_) / 1e6, strftime('%b %d %H:%M', localtime((stat $_)[9])) for @c;
  print "(none yet)\n" unless @c;
  exit;
}
if ($arg eq '--restore') {
  my $db = db_path();
  my ($c) = grep { good($_) } copies() or die "No good copy in $OUT\n";
  move($db, "$db.broken-" . strftime('%Y%m%d-%H%M', localtime)) if -e $db;
  unlink "$db-journal", "$db-wal", "$db-shm";
  copy($c, $db) or die "can't copy $c: $!\n";
  say_log("restored the index from $c (the old one kept as index.db.broken-…)");
  exit;
}

open my $lock, '>', "$OUT/.lock" or die "$!\n";
flock($lock, LOCK_EX | LOCK_NB) or exit;   # one copy at a time
my ($newest) = copies();
exit if $arg ne '--now' && $newest && time - (stat $newest)[9] < 20 * 3600;
unlink glob("$OUT/*.tmp");   # half a copy from a power cut

my $name = "$OUT/index-" . strftime('%Y-%m-%d', localtime) . '.db';
my $tmp = "$name.tmp";
my $t = time;
eval { sql(".backup '$tmp'") };
if ($@ || !-s $tmp) { say_log("copy failed: " . ($@ =~ s/\s+$//r)); unlink $tmp; exit 1 }
unless (good($tmp)) {
  say_log("the copy fails its check: the index itself may be damaged. Good copies kept; perl backup.pl --restore puts one back");
  unlink $tmp; exit 1;
}
unlink $name; move($tmp, $name) or die "can't rename $tmp: $!\n";
# His changes in plain text (site.pl writes every like, super like, hide, time and caption edit to changes.jsonl;
# Dec 3, his words: "I need to know for a fact they are saved"): copied too.
copy("$DIR/changes.jsonl", "$OUT/changes.jsonl") if -s "$DIR/changes.jsonl";
my @all = copies();
unlink @all[$KEEP .. $#all] if @all > $KEEP;
say_log(sprintf "copied the index (%d MB, %d s) to %s; %d kept", (-s $name) / 1e6, time - $t, $name =~ s{.*/}{}r, min_n(scalar @all, $KEEP));
sub min_n { $_[0] < $_[1] ? $_[0] : $_[1] }
