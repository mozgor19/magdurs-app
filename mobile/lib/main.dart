import 'package:shared_preferences/shared_preferences.dart';
import 'package:share_plus/share_plus.dart';

import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import 'dart:async';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

part 'clubs.dart';

void main() => runApp(const Magdurs());

enum Game {
  tr('Wordle TR', 'https://wordleturkce.bundle.app/', 0xffbce8cd),
  en(
    'Wordle EN',
    'https://www.nytimes.com/games/wordle/index.html',
    0xffffe298,
  ),
  krill('Krillion', 'https://krillion.io/', 0xffb8dffa),
  nad('Nadidle', 'https://fevkaladle.com/nadidle/', 0xffdbccff);

  const Game(this.title, this.url, this.tint);
  final String title, url;
  final int tint;
  bool accepts(String? address) => address == url;
  String? fromShare(String text) {
    if (text.length > 4096 || text.contains('Mağdurs •')) return null;
    if (this == Game.tr || this == Game.krill) {
      if (RegExp(
        r'\b(nadidle|wordle en)\b',
        caseSensitive: false,
      ).hasMatch(text)) {
        return null;
      }
      if (this == Game.tr &&
          RegExp(r'krillion', caseSensitive: false).hasMatch(text)) {
        return null;
      }
      if (this == Game.krill &&
          RegExp(r'wordle', caseSensitive: false).hasMatch(text)) {
        return null;
      }
      text = text
          .replaceAll(RegExp(r'[\u00a0\u202f]'), ' ')
          .replaceAll(RegExp(r'[:(]'), ' ')
          .replaceAll(RegExp(r'[)]'), ' ');
      if (this == Game.krill) {
        final meters = RegExp(
          r'(?:^|\s)(\d{1,4}|\d[.,]\d{3})\s*(?:m|meters?|metre)\b',
          caseSensitive: false,
        ).allMatches(text).toList();
        final points = RegExp(
          r'(?:^|\s)(\d{1,3})\s*(?:pts?|points?|puan)\b',
          caseSensitive: false,
        ).allMatches(text).toList();
        if (meters.length != 1 || points.length > 1) return null;
        final n = int.parse(meters.single[1]!.replaceAll(RegExp(r'[.,]'), ''));
        if (points.isNotEmpty && n != 10 * int.parse(points.single[1]!)) {
          return null;
        }
        return valid('$n m');
      }
    }
    final pattern = index < 2
        ? RegExp(r'(?:^|\s)([1-6xX])\s*/\s*6(?=\s|$|\*)')
        : RegExp(
            r'(?:^|\s)(\d{1,4}|\d[.,]\d{3})\s*(?:m|meters?|metre)\b',
            caseSensitive: false,
          );
    final matches = pattern.allMatches(text).toList();
    if (matches.length != 1) return null;
    final value = matches.single.group(1)!;
    return valid(
      index < 2
          ? '${value.toUpperCase()}/6'
          : '${value.replaceAll(RegExp(r'[.,]'), '')} m',
    );
  }

  String? valid(String value) {
    final word = index < 2;
    if (word) return RegExp(r'^[1-6X]/6$').hasMatch(value) ? value : null;
    if (!RegExp(r'^(0|[1-9][0-9]{0,3}) m$').hasMatch(value)) return null;
    return int.parse(value.split(' ').first) <= 7000 ? value : null;
  }
}

String today() => DateTime.now()
    .toUtc()
    .add(const Duration(hours: 3))
    .toIso8601String()
    .substring(0, 10);
typedef Surface = Widget Function(Game game, ValueChanged<String> onScore);

class Magdurs extends StatelessWidget {
  const Magdurs({super.key, this.surface, this.send, this.clock = today});
  final ValueChanged<String>? send;
  final String Function() clock;
  final Surface? surface;
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorSchemeSeed: const Color(0xff225342),
      scaffoldBackgroundColor: const Color(0xfffaf8f1),
      appBarTheme: const AppBarTheme(backgroundColor: Color(0xfffaf8f1)),
    ),
    home: Home(surface: surface, clock: clock, send: send),
  );
}

class Home extends StatefulWidget {
  const Home({super.key, this.surface, this.send, required this.clock});
  final ValueChanged<String>? send;
  final String Function() clock;
  final Surface? surface;
  @override
  State<Home> createState() => _HomeState();
}

String identity(String name) => name
    .trim()
    .replaceAll(RegExp(r'\s+'), ' ')
    .replaceAll('I', 'ı')
    .replaceAll('İ', 'i')
    .toLowerCase();
bool goodName(String name) => RegExp(
  r"^[\p{L}\p{N}][\p{L}\p{N} ._'\-]{0,23}$",
  unicode: true,
).hasMatch(name);

class Packet {
  final String name, date;
  final Map<String, String> values;
  Packet(this.name, this.date, this.values);
  String get text => [
    'Mağdurs • $date',
    name,
    '',
    for (final g in Game.values) '${g.title}  ${values[g.name] ?? "—"}',
  ].join('\n');
  static Packet? parse(String text, String now) {
    final lines = text
        .trim()
        .split(RegExp(r'\r?\n'))
        .where((s) => s.trim().isNotEmpty)
        .toList();
    if (lines.length != 6 || !lines.first.startsWith('Mağdurs • ')) return null;
    final date = lines.first.substring('Mağdurs • '.length);
    final name = lines[1].trim();
    if (!goodName(name) ||
        !RegExp(r'^\d{4}-\d\d-\d\d$').hasMatch(date) ||
        date.compareTo(now) > 0 ||
        date.compareTo('2000-01-01') < 0 ||
        DateTime.tryParse(date)?.toIso8601String().substring(0, 10) != date) {
      return null;
    }
    final scores = <String, String>{};
    for (final g in Game.values) {
      final line = lines[g.index + 2];
      if (!line.startsWith('${g.title} ')) return null;
      final v = line.substring(g.title.length).trim();
      if (v == '—') continue;
      if (g.valid(v) != v) return null;
      scores[g.name] = v;
    }
    return scores.isEmpty ? null : Packet(name, date, scores);
  }
}

class _HomeState extends State<Home> with WidgetsBindingObserver {
  late final Clubs clubs = Clubs(() {
    if (mounted) setState(() {});
  });
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) refresh();
    clubs.visible(state == AppLifecycleState.resumed);
  }

  Future<void> groupMenu() async {
    final link = clubs.active;
    final opt = await showDialog<String>(
      context: context,
      builder: (c) {
        Widget choice(String id, String text, IconData icon) => ListTile(
          leading: Icon(icon),
          title: Text(text),
          onTap: () => Navigator.pop(c, id),
        );
        return SimpleDialog(
          title: const Text('Gruplar'),
          children: [
            if (link != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Text(link.origin),
              ),
            if (link != null)
              choice('local', 'Cihazdaki sonuçlar', Icons.phone_android),
            for (final l in clubs.links.values)
              choice(
                l.id,
                l.title,
                l.id == link?.id ? Icons.check_circle : Icons.group_outlined,
              ),
            choice('join', 'Davetle katıl', Icons.person_add_alt),
            choice('create', 'Grup oluştur', Icons.add_circle_outline),
            if (clubs.admin) ...[
              choice('invite', 'Davet bağlantısı oluştur', Icons.link),
              choice('cancel', 'Açık daveti iptal et', Icons.link_off),
              for (final p in clubs.players.where((p) => !p['me']))
                choice(
                  'remove:${p["name"]}',
                  '${p["name"]} · Erişimi kaldır',
                  Icons.person_remove_outlined,
                ),
            ] else if (link != null && clubs.snapshot != null)
              choice('logout', 'Gruptan ayrıl', Icons.logout),
          ],
        );
      },
    );
    if (!mounted || opt == null || link != clubs.active) return;
    try {
      if (opt == 'local' || clubs.links.containsKey(opt)) {
        await clubs.select(clubs.links[opt]);
        return;
      }
      if (opt == 'join' || opt == 'create') {
        await showDialog<void>(
          barrierDismissible: false,
          context: context,
          builder: (_) => ClubSetup(clubs, opt == 'create'),
        );
        return;
      }
      if (link == null) return;
      final remove = opt.startsWith('remove:');
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(
            opt == 'invite'
                ? 'Davet oluşturulsun mu?'
                : opt == 'cancel'
                ? 'Davet iptal edilsin mi?'
                : remove
                ? 'Üye çıkarılsın mı?'
                : 'Gruptan ayrılmak istiyor musun?',
          ),
          content: Text(
            opt == 'invite'
                ? 'Tek kullanımlık bağlantı 24 saat geçerlidir. Önceki davet iptal edilir.'
                : remove
                ? '${opt.substring(7)} artık gruba erişemez.'
                : opt == 'logout'
                ? 'Tekrar katılmak için yeni davet gerekir.'
                : 'Açık bağlantı artık kullanılamaz.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Vazgeç'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Onayla'),
            ),
          ],
        ),
      );
      if (confirmed != true || link != clubs.active) return;
      final response = await clubs.command(remove ? 'remove' : opt, {
        if (remove) 'target': opt.substring(7),
      });
      if (!mounted) return;
      if (opt == 'invite') {
        final url = '${link.id}.${response["invite"]}';
        await showDialog<void>(
          context: context,
          builder: (c) => AlertDialog(
            title: const Text('Tek kullanımlık davet'),
            content: SelectableText(url),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(c),
                child: const Text('Kapat'),
              ),
              FilledButton(
                onPressed: () async {
                  await Clipboard.setData(ClipboardData(text: url));
                  if (c.mounted) Navigator.pop(c);
                },
                child: const Text('Kopyala'),
              ),
            ],
          ),
        );
      }
    } on GroupError catch (e) {
      if (mounted) note(e.message);
    } catch (_) {
      if (mounted) note('Grup işlemi tamamlanamadı.');
    }
  }

  static const key = 'magdurs.v1';
  Map<String, dynamic> db = {};
  String get name =>
      clubs.enabled ? (clubs.mine?['name'] ?? 'Üye') : db['name'] ?? '';
  late String current = widget.clock(), day = current;
  SharedPreferences? prefs;
  bool failed = false, busy = false;
  late final Timer timer;
  Map<String, dynamic> get records =>
      clubs.enabled ? clubs.friends : Map<String, dynamic>.from(db[day] ?? {});
  Map<String, String> get scores => clubs.enabled
      ? clubs.scores
      : Map<String, String>.from(records['self'] ?? {});
  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 5), (_) => refresh());
    WidgetsBinding.instance.addObserver(this);
    load();
    clubs.load(day);
  }

  Future<void> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final loaded =
          jsonDecode(p.getString(key) ?? '{}') as Map<String, dynamic>;
      if (mounted) {
        setState(() {
          db = loaded;
          prefs = p;
        });
      }
    } catch (_) {
      if (mounted) setState(() => failed = true);
    }
  }

  void refresh() {
    final now = widget.clock();
    if (current != now) {
      setState(() {
        if (day == current) day = now;
        current = now;
        clubs.refreshDay(day);
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    clubs.close();
    timer.cancel();
    super.dispose();
  }

  void note(String message) =>
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
  Future<bool> write(Map<String, dynamic> next) async {
    if (busy) return false;
    setState(() => busy = true);
    try {
      if (!await prefs!.setString(key, jsonEncode(next))) {
        throw StateError('write');
      }
      if (mounted) setState(() => db = next);
      return true;
    } catch (_) {
      if (mounted) note('Kaydedilemedi. Tekrar dene.');
      return false;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<bool> profile() async {
    final selected = clubs.active;
    var value = name;
    String? error;
    final chosen = await showDialog<String>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, update) => AlertDialog(
          title: const Text('Oyuncu adı'),
          content: TextFormField(
            initialValue: name,
            autofocus: true,
            maxLength: 24,
            decoration: InputDecoration(errorText: error),
            onChanged: (v) => value = v.trim(),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c),
              child: const Text('Vazgeç'),
            ),
            FilledButton(
              onPressed: () {
                if (!goodName(value) ||
                    db.entries.any(
                      (e) =>
                          e.key != 'name' &&
                          (e.value as Map).containsKey(
                            'friend:${identity(value)}',
                          ),
                    )) {
                  update(() => error = 'Geçerli, farklı bir ad seç');
                  return;
                }
                Navigator.pop(c, value);
              },
              child: const Text('Adı kaydet'),
            ),
          ],
        ),
      ),
    );
    if (chosen == null || !mounted || selected != clubs.active) return false;
    if (clubs.enabled) {
      try {
        await clubs.command('rename', {'name': chosen});
        return true;
      } on GroupError catch (e) {
        if (mounted) note(e.message);
        return false;
      }
    }
    return write({...db, 'name': chosen});
  }

  Future<void> enter(Game game, [String? initial]) async {
    refresh();
    final opened = day;
    final selected = clubs.active;
    final result = await showDialog<String>(
      context: context,
      builder: (c) => Entry(game, initial),
    );
    if (!mounted || result == null) return;
    refresh();
    if (selected != clubs.active) {
      note('Grup değişti. Sonuç kaydedilmedi.');
      return;
    }
    if (opened != day) {
      note('Gün değişti. Önceki günü açıp sonucu gir.');
      return;
    }
    await saveScore(game, result);
  }

  Future<void> saveScore(Game game, String result) async {
    if (clubs.enabled) {
      try {
        await clubs.command('save', {'game': game.index, 'score': result});
      } on GroupError catch (e) {
        if (mounted) note(e.message);
      }
      return;
    }
    await write({
      ...db,
      day: {
        ...records,
        'self': {...scores, game.name: result},
      },
    });
  }

  Future<void> play(Game game) async {
    refresh();
    final opened = day;
    final selected = clubs.active;
    clubs.playing = true;
    clubs.timer?.cancel();
    final value = await Navigator.push<String>(
      context,
      MaterialPageRoute(builder: (_) => Play(game, widget.surface)),
    );
    if (!mounted) return;
    refresh();
    clubs.playing = false;
    if (day == opened &&
        selected == clubs.active &&
        value != null &&
        game.valid(value) != null) {
      await saveScore(game, value);
    } else if (value != null) {
      note('Gün veya grup değişti. Sonuç kaydedilmedi.');
    }
    if (mounted && clubs.enabled) unawaited(clubs.poll());
  }

  Future<void> preview() async {
    refresh();
    if (scores.isEmpty) {
      note('Önce bir sonuç kaydet.');
      return;
    }
    if (name.isEmpty && !await profile()) return;
    if (!mounted) return;
    final text = Packet(name, day, scores).text;
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Paylaşım önizlemesi'),
        scrollable: true,
        content: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Kapat'),
          ),
          FilledButton(
            onPressed: () async {
              final box = c.findRenderObject() as RenderBox;
              try {
                if (widget.send != null) {
                  widget.send!(text);
                } else {
                  await SharePlus.instance.share(
                    ShareParams(
                      text: text,
                      sharePositionOrigin:
                          box.localToGlobal(Offset.zero) & box.size,
                    ),
                  );
                }
              } catch (_) {
                if (mounted) note('Paylaşım açılamadı.');
              }
            },
            child: const Text('Paylaş'),
          ),
        ],
      ),
    );
  }

  Future<void> receive() async {
    if (name.isEmpty && !await profile()) return;
    if (!mounted) return;
    Packet? candidate;
    String? error;
    final packet = await showDialog<Packet>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, update) => AlertDialog(
          scrollable: true,
          title: const Text('Arkadaş sonucu'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Mağdurs mesajını panodan al. Skorlar kendi oyununu tamamlayınca açılır.',
              ),
              TextButton.icon(
                icon: const Icon(Icons.paste),
                label: const Text('Panodan al'),
                onPressed: () async {
                  Packet? result;
                  try {
                    final pasted = await Clipboard.getData(
                      Clipboard.kTextPlain,
                    );
                    result = Packet.parse(pasted?.text ?? '', widget.clock());
                  } catch (_) {}
                  if (!c.mounted) return;
                  update(() {
                    candidate =
                        result != null &&
                            identity(result.name) != identity(name)
                        ? result
                        : null;
                    error = candidate == null
                        ? 'Farklı bir oyuncunun geçerli mesajı gerekli.'
                        : null;
                  });
                },
              ),
              if (error != null) Text(error!),
              if (candidate != null)
                Text(
                  '${candidate!.name} • ${candidate!.date} • ${candidate!.values.length} oyun\nAynı oyunlar güncellenir.',
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c),
              child: const Text('Vazgeç'),
            ),
            FilledButton(
              onPressed: candidate == null
                  ? null
                  : () => Navigator.pop(c, candidate),
              child: const Text('İçe aktarmayı onayla'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || packet == null) return;
    final id = 'friend:${identity(packet.name)}';
    final history = db[packet.date] ?? {};
    final updated = {
      ...db,
      packet.date: {
        ...history,
        id: {...?history[id] as Map?, ...packet.values, 'name': packet.name},
      },
    };
    if (await write(updated) && mounted) setState(() => day = packet.date);
  }

  void move(int delta) {
    setState(() {
      day = delta == 0
          ? current
          : DateTime.parse('${day}T12:00Z')
                .add(Duration(days: delta))
                .toIso8601String()
                .substring(0, 10);
      clubs.refreshDay(day);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (prefs == null) {
      return Scaffold(
        body: Center(
          child: failed
              ? const Text('Kayıtlar açılamadı.')
              : const CircularProgressIndicator(),
        ),
      );
    }
    final mine = scores;
    final friends = records.entries.where((e) => e.key.startsWith('friend:'));
    return Scaffold(
      body: SafeArea(
        child: Listener(
          onPointerDown: (_) => clubs.touch(),
          child: AbsorbPointer(
            absorbing: busy || clubs.writing,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Mağdurs',
                          style: Theme.of(context).textTheme.headlineMedium
                              ?.copyWith(fontWeight: FontWeight.w900),
                        ),
                      ),
                      Flexible(
                        child: TextButton.icon(
                          onPressed: profile,
                          icon: const Icon(Icons.person_outline),
                          label: Text(
                            name.isEmpty ? 'Adını gir' : name,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ],
                  ),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          key: const Key('clubs'),
                          onPressed: groupMenu,
                          icon: const Icon(Icons.groups_outlined),
                          label: Text(
                            clubs.active?.title ?? 'Özel gruplar',
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                      if (clubs.enabled) ...[
                        const SizedBox(width: 8),
                        Text(
                          clubs.status,
                          style: const TextStyle(fontSize: 12),
                        ),
                        IconButton(
                          tooltip: 'Grubu yenile',
                          onPressed: () => clubs.visible(true),
                          icon: const Icon(Icons.refresh),
                        ),
                      ],
                    ],
                  ),
                  if (clubs.lastError.isNotEmpty) Text(clubs.lastError),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      IconButton(
                        tooltip: 'Önceki gün',
                        onPressed: day == '2000-01-01' ? null : () => move(-1),
                        icon: const Icon(Icons.chevron_left),
                      ),
                      TextButton(
                        onPressed: () => move(0),
                        child: Text('$day  ·  ${mine.length}/4 oyun'),
                      ),
                      IconButton(
                        tooltip: 'Sonraki gün',
                        onPressed: day == current ? null : () => move(1),
                        icon: const Icon(Icons.chevron_right),
                      ),
                    ],
                  ),
                  LinearProgressIndicator(
                    value: mine.length / 4,
                    minHeight: 7,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  const SizedBox(height: 12),
                  for (final g in Game.values)
                    Card(
                      elevation: 0,
                      color: Color(g.tint),
                      margin: const EdgeInsets.only(bottom: 9),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(13, 9, 8, 9),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                g.title,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 17,
                                ),
                              ),
                            ),
                            TextButton(
                              key: ValueKey('edit-${g.name}'),
                              onPressed: () => enter(g, mine[g.name]),
                              child: Text(mine[g.name] ?? 'Elle gir'),
                            ),
                            if (day == current)
                              FilledButton(
                                key: ValueKey('play-${g.name}'),
                                onPressed: () => play(g),
                                child: const Text('Oyna'),
                              ),
                          ],
                        ),
                      ),
                    ),
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        'Grup tablosu',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      if (!clubs.enabled)
                        TextButton(
                          onPressed: receive,
                          child: const Text('Sonuç içe aktar'),
                        ),
                    ],
                  ),
                  const Text(
                    'Kendi sonucunu kaydedince arkadaşlarının skoru açılır.',
                  ),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: DataTable(
                      horizontalMargin: 6,
                      columnSpacing: 16,
                      columns: [
                        const DataColumn(label: Text('Oyuncu')),
                        for (final g in Game.values)
                          DataColumn(label: Text(g.title)),
                      ],
                      rows: [
                        DataRow(
                          cells: [
                            DataCell(
                              Text(name.isEmpty ? 'Sen' : '$name (sen)'),
                            ),
                            for (final g in Game.values)
                              DataCell(Text(mine[g.name] ?? '—')),
                          ],
                        ),
                        for (final friend in friends)
                          DataRow(
                            cells: [
                              DataCell(Text(friend.value['name'])),
                              for (final g in Game.values)
                                DataCell(
                                  mine[g.name] == null
                                      ? const Icon(Icons.lock_outline, size: 16)
                                      : Text(friend.value[g.name] ?? '—'),
                                ),
                            ],
                          ),
                      ],
                    ),
                  ),
                  Text(
                    clubs.enabled
                        ? 'Onayladığın skorlar bu grupta paylaşılır.'
                        : 'Kayıtlar bu cihazda kalır. Günler İstanbul saatine göre ayrılır.',
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: FilledButton.icon(
            onPressed: busy ? null : preview,
            icon: const Icon(Icons.share_outlined),
            label: const Text('Paylaşım önizlemesi'),
          ),
        ),
      ),
    );
  }
}

class Entry extends StatefulWidget {
  const Entry(this.game, this.initial, {super.key});
  final Game game;
  final String? initial;
  @override
  State<Entry> createState() => _EntryState();
}

class _EntryState extends State<Entry> {
  late final input = TextEditingController(text: widget.initial ?? '');
  String? error;
  @override
  void dispose() {
    input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(widget.game.title),
    scrollable: true,
    content: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        TextField(
          controller: input,
          decoration: InputDecoration(
            labelText: widget.game.index < 2
                ? 'Deneme (3/6 veya X/6)'
                : 'Derinlik (300 m)',
            errorText: error,
          ),
        ),
        TextButton.icon(
          icon: const Icon(Icons.content_paste),
          label: const Text('Oyun mesajından al'),
          onPressed: () async {
            String? value;
            try {
              value = widget.game.fromShare(
                (await Clipboard.getData(Clipboard.kTextPlain))?.text ?? '',
              );
            } catch (_) {}
            if (!mounted) return;
            setState(() {
              if (value != null) input.text = value;
              if (value == null &&
                  (widget.game == Game.tr || widget.game == Game.krill)) {
                input.clear();
              }
              error = value == null ? 'Skor okunamadı. Elle gir.' : null;
            });
          },
        ),
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Vazgeç'),
      ),
      FilledButton(
        onPressed: () {
          var s = input.text.trim().toUpperCase();
          if (widget.game.index >= 2) {
            s = '${s.replaceFirst(RegExp(r'\s*M$'), '')} m';
          }
          final checked = widget.game.valid(s);
          if (checked == null) {
            setState(() => error = 'Sonucu kontrol et');
            return;
          }
          Navigator.pop(context, checked);
        },
        child: const Text('Kaydet'),
      ),
    ],
  );
}

class Play extends StatefulWidget {
  const Play(this.game, this.surface, {super.key});
  final Game game;
  final Surface? surface;
  @override
  State<Play> createState() => _PlayState();
}

class _PlayState extends State<Play> {
  String? candidate;
  late final Widget view;
  Future<void> review([String? value]) async {
    final score = await showDialog<String>(
      context: context,
      builder: (_) => Entry(widget.game, value),
    );
    if (mounted && score != null) Navigator.pop(context, score);
  }

  @override
  void initState() {
    super.initState();
    void update(String raw) {
      final next = widget.game.valid(raw);
      if (mounted && candidate != next) setState(() => candidate = next);
    }

    view =
        widget.surface?.call(widget.game, update) ??
        GameView(widget.game, update);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.game.title)),
    body: SafeArea(
      child: Column(
        children: [
          Expanded(child: view),
          if (candidate == null && widget.game == Game.tr)
            const Text(
              'Oyun bitince istatistikleri kapatıp tahtayı göster.',
              textAlign: TextAlign.center,
            ),
          if (candidate == null && widget.game == Game.krill)
            const Text(
              'Dalış bitince Surface ile sonuç ekranını aç.',
              textAlign: TextAlign.center,
            ),
          Wrap(
            alignment: WrapAlignment.center,
            children: [
              if (candidate != null)
                FilledButton(
                  onPressed: () => review(candidate),
                  child: Text('Sonucu incele · $candidate'),
                ),
              TextButton(
                onPressed: () => review(),
                child: const Text('Sonucu elle gir'),
              ),
              TextButton(
                onPressed: () async {
                  String? value;
                  try {
                    value = widget.game.fromShare(
                      (await Clipboard.getData(Clipboard.kTextPlain))?.text ??
                          '',
                    );
                  } catch (_) {}
                  if (mounted) await review(value);
                },
                child: const Text('Panodan al'),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class GameView extends StatefulWidget {
  const GameView(this.game, this.onScore, {super.key});
  final Game game;
  final ValueChanged<String> onScore;
  @override
  State<GameView> createState() => _GameViewState();
}

class _GameViewState extends State<GameView> {
  WebViewController? controller;
  Timer? timer;
  bool blocked = false, busy = false;
  int epoch = 0;
  String previous = '';
  void reset() {
    if (!mounted) return;
    epoch++;
    previous = '';
    widget.onScore('');
  }

  void stop() {
    if (!mounted) return;
    timer?.cancel();
    reset();
    setState(() => blocked = true);
  }

  @override
  void initState() {
    super.initState();
    start();
  }

  Future<void> start() async {
    try {
      final c = WebViewController();
      if (c.platform is AndroidWebViewController) {
        final android = c.platform as AndroidWebViewController;
        await android.setAllowFileAccess(false);
        await android.setAllowContentAccess(false);
        await android.setMixedContentMode(MixedContentMode.neverAllow);
        final cookies =
            WebViewCookieManager().platform as AndroidWebViewCookieManager;
        await cookies.setAcceptThirdPartyCookies(android, false);
      }
      final game = widget.game;
      final js = (await rootBundle.loadString('assets/result.js'))
          .replaceFirst('__PAGE__', game.url);
      await c.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (r) {
            final scheme = Uri.tryParse(r.url)?.scheme;
            if (!r.isMainFrame) {
              return ['https', 'about', 'blob', 'data'].contains(scheme)
                  ? NavigationDecision.navigate
                  : NavigationDecision.prevent;
            }
            if (!game.accepts(r.url)) {
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Oyun dışı bağlantı açılmadı.')),
                );
              }
              return NavigationDecision.prevent;
            }
            reset();
            return NavigationDecision.navigate;
          },
          onPageStarted: (url) {
            reset();
            if (!game.accepts(url)) stop();
          },
          onUrlChange: (e) {
            if (e.url != null && !game.accepts(e.url)) reset();
          },
          onWebResourceError: (e) {
            if (e.isForMainFrame == true) stop();
          },
        ),
      );
      await c.setJavaScriptMode(JavaScriptMode.unrestricted);
      if (!mounted) return;
      setState(() => controller = c);
      await c.loadRequest(Uri.parse(game.url));
      if (!mounted || blocked) return;
      timer = Timer.periodic(const Duration(seconds: 1), (_) async {
        if (busy || blocked || !mounted) return;
        if (WidgetsBinding.instance.lifecycleState !=
                AppLifecycleState.resumed ||
            ModalRoute.of(context)?.isCurrent != true) {
          reset();
          return;
        }
        busy = true;
        final stamp = epoch;
        try {
          if (!game.accepts(await c.currentUrl())) {
            reset();
            return;
          }
          final result = await c.runJavaScriptReturningResult(js);
          final url = await c.currentUrl();
          if (!mounted) return;
          if (stamp != epoch ||
              !game.accepts(url) ||
              WidgetsBinding.instance.lifecycleState !=
                  AppLifecycleState.resumed ||
              ModalRoute.of(context)?.isCurrent != true) {
            reset();
            return;
          }
          var raw = result.toString();
          if (raw.startsWith('"')) raw = jsonDecode(raw) as String;
          final score = game.valid(raw) ?? '';
          widget.onScore(previous == score ? score : '');
          previous = score;
        } catch (_) {
          reset();
        } finally {
          busy = false;
        }
      });
    } catch (_) {
      stop();
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (blocked) {
      return const Center(
        child: Text('Oyun açılamadı. Sonucu elle girebilirsin.'),
      );
    }
    if (controller == null) {
      return const Center(child: CircularProgressIndicator());
    }
    return WebViewWidget(controller: controller!);
  }
}
