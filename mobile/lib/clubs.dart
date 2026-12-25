part of 'main.dart';

String randomId() {
  final random = Random.secure();
  return List.generate(
    16,
    (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
  ).join();
}

String apiOrigin(String value) {
  final uri = Uri.tryParse(value.trim());
  if (uri == null ||
      uri.host.isEmpty ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment ||
      (uri.path.isNotEmpty && uri.path != '/') ||
      !(uri.scheme == 'https' ||
          (kDebugMode &&
              uri.scheme == 'http' &&
              ['127.0.0.1', '10.0.2.2', 'localhost'].contains(uri.host)))) {
    throw const FormatException('HTTPS sunucu adresi gerekli.');
  }
  return uri.origin;
}

typedef Transport = Future<Map<String, dynamic>> Function(
  String,
  Map<String, dynamic>,
);

class GroupError implements Exception {
  final String message;
  final int code;
  const GroupError(this.message, [this.code = 0]);
  @override
  String toString() => message;
}

Future<Map<String, dynamic>> requestGroup(
  String origin,
  Map<String, dynamic> data,
) async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
  try {
    final request = await client.postUrl(Uri.parse('${apiOrigin(origin)}/api'));
    request.followRedirects = false;
    request.headers.contentType = ContentType.json;
    request.add(utf8.encode(jsonEncode(data)));
    final response = await request.close().timeout(const Duration(seconds: 12));
    final raw = await response
        .transform(utf8.decoder)
        .join()
        .timeout(const Duration(seconds: 10));
    final result = jsonDecode(raw);
    if (response.statusCode != 200) {
      throw GroupError(
        result is String ? result : 'Sunucu hatası.',
        response.statusCode,
      );
    }
    return result as Map<String, dynamic>;
  } on GroupError {
    rethrow;
  } catch (_) {
    throw const GroupError('Bağlantı kurulamadı. Sunucuyu kontrol et.');
  } finally {
    client.close(force: true);
  }
}

class GroupLink {
  final String origin, room, token, title;
  const GroupLink(this.origin, this.room, this.token, this.title);
  String get id => '$origin/#$room';
  Map<String, String> toJson() => {
    'origin': origin,
    'room': room,
    'token': token,
    'title': title,
  };
  factory GroupLink.from(Map<String, dynamic> v) =>
      GroupLink(apiOrigin(v['origin']), v['room'], v['token'], v['title']);
}

class Clubs {
  final Transport transport;
  final VoidCallback changed;
  final FlutterSecureStorage vault = const FlutterSecureStorage();
  static const key = 'magdurs.rooms.v1';
  final Map<String, GroupLink> links = {};
  GroupLink? active;
  Map<String, dynamic>? snapshot;
  bool foreground = true, playing = false, closed = false, writing = false;
  String day = '', status = '', lastError = '';
  int generation = 0, quiet = 0;
  Timer? timer;
  DateTime touched = DateTime.now();
  Clubs(this.changed, {this.transport = requestGroup});

  bool get enabled => active != null;
  bool get admin => snapshot?['admin'] == true;
  List<Map<String, dynamic>> get players =>
      List<Map<String, dynamic>>.from(snapshot?['players'] ?? []);
  Map<String, dynamic>? get mine =>
      players.where((p) => p['me'] == true).firstOrNull;
  Map<String, String> get scores {
    final list = mine?['scores'] as List?;
    return {
      if (list != null)
        for (final g in Game.values)
          if (g.valid(list[g.index]) != null) g.name: list[g.index],
    };
  }

  Map<String, dynamic> get friends => {
    for (final p in players)
      if (p['me'] != true)
        'friend:${p["name"]}': {
          'name': p['name'],
          for (final g in Game.values)
            if (scores.containsKey(g.name) &&
                g.valid(p['scores'][g.index]) != null)
              g.name: p['scores'][g.index],
        },
  };
  Future<void> persist() => vault.write(
    key: key,
    value: jsonEncode({
      'active': active?.id,
      'links': links.values.map((l) => l.toJson()).toList(),
    }),
  );
  Future<void> load(String date) async {
    day = date;
    try {
      final raw = await vault.read(key: key);
      if (raw == null || closed) return;
      final data = jsonDecode(raw);
      for (final value in data['links']) {
        final item = GroupLink.from(value);
        links[item.id] = item;
      }
      active = links[data['active']];
      if (enabled) {
        changed();
        await poll();
      }
    } catch (_) {
      lastError = 'Güvenli depoya erişilemedi.';
    }
  }

  void close() {
    closed = true;
    generation++;
    timer?.cancel();
  }

  void refreshDay(String date) {
    if (day == date) return;
    day = date;
    snapshot = null;
    generation++;
    quiet = 0;
    if (enabled && !writing) unawaited(poll());
  }

  void visible(bool value) {
    foreground = value;
    if (!value) timer?.cancel();
    if (value && enabled && !playing && !writing) {
      touched = DateTime.now();
      quiet = 0;
      unawaited(poll());
    }
  }

  void touch() {
    final stale = DateTime.now().difference(touched).inSeconds > 60;
    touched = DateTime.now();
    if (stale && enabled && !writing && !playing) unawaited(poll());
  }

  void schedule() {
    timer?.cancel();
    if (!enabled ||
        closed ||
        playing ||
        !foreground ||
        writing ||
        DateTime.now().difference(touched).inMinutes >= 5) {
      return;
    }
    timer = Timer(Duration(seconds: min(120, 8 << quiet)), poll);
  }

  Map<String, dynamic> body(GroupLink link, String action) => {
    'room': link.room,
    'token': link.token,
    'day': day,
    'action': action,
  };
  Future<void> poll() async {
    if (!enabled || writing || closed || playing || !foreground) return;
    timer?.cancel();
    final link = active!;
    final seq = ++generation;
    try {
      final data = await transport(link.origin, {
        ...body(link, 'read'),
        if (snapshot != null) 'wait': snapshot!['version'],
      });
      if (closed || generation != seq) return;
      if (data['unchanged'] != true) {
        snapshot = data;
        quiet = 0;
      } else {
        quiet = min(4, quiet + 1);
      }
      status = 'Eşitlendi';
    } catch (e) {
      if (closed || generation != seq) return;
      if (e is GroupError && e.code == 403) {
        snapshot = null;
        links.remove(link.id);
        active = null;
        lastError = 'Grup erişimi iptal edildi.';
        try {
          await persist();
        } catch (_) {}
      } else {
        status = 'Bağlantı yok';
        quiet = 3;
      }
    } finally {
      if (!closed && seq == generation) {
        changed();
        schedule();
      }
    }
  }

  Future<void> select(GroupLink? link) async {
    if (writing) return;
    generation++;
    timer?.cancel();
    snapshot = null;
    active = link;
    quiet = 0;
    status = '';
    lastError = '';
    touched = DateTime.now();
    changed();
    await persist();
    if (enabled) await poll();
  }

  Future<Map<String, dynamic>> command(
    String action,
    Map<String, dynamic> fields, {
    GroupLink? link,
  }) async {
    final target = link ?? active;
    if (target == null || writing) throw const GroupError('Grup hazır değil.');
    timer?.cancel();
    writing = true;
    generation++;
    touched = DateTime.now();
    final date = day;
    try {
      final data = await transport(target.origin, {
        ...body(target, action),
        ...fields,
      });
      if (closed) return data;
      if (data['signedOut'] == true) {
        links.remove(target.id);
        active = null;
        snapshot = null;
        await persist();
      } else {
        if (link != null) {
          active = GroupLink(
            target.origin,
            target.room,
            target.token,
            data['title'],
          );
          links[target.id] = active!;
          await persist();
        }
        snapshot = date == day ? data : null;
      }
      lastError = '';
      status = 'Eşitlendi';
      quiet = 0;
      return data;
    } on GroupError catch (e) {
      if (link == null && e.code == 403) {
        snapshot = null;
        status = 'Erişim doğrulanamadı';
      }
      rethrow;
    } finally {
      writing = false;
      if (!closed) {
        changed();
        schedule();
      }
    }
  }
}

class ClubSetup extends StatefulWidget {
  const ClubSetup(this.clubs, this.create, {super.key});
  final Clubs clubs;
  final bool create;
  @override
  State<ClubSetup> createState() => _ClubSetupState();
}

class _ClubSetupState extends State<ClubSetup> {
  final origin = TextEditingController(
    text: const String.fromEnvironment('API_ORIGIN'),
  );
  final title = TextEditingController();
  final name = TextEditingController();
  final key = TextEditingController();
  String error = '';
  bool saving = false;
  @override
  void dispose() {
    for (final field in [origin, title, name, key]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> submit() async {
    if (saving) return;
    setState(() {
      saving = true;
      error = '';
    });
    try {
      final base = apiOrigin(origin.text);
      final parts = RegExp(r'^#([a-f0-9]{32})\.([a-f0-9]{48})$')
          .firstMatch('#${Uri.tryParse(key.text.trim())?.fragment}');
      final create = widget.create;
      if (!goodName(name.text.trim()) ||
          create && !goodName(title.text.trim())) {
        throw const GroupError('Adı kontrol et.');
      }
      if (!create &&
          (parts == null || Uri.parse(key.text.trim()).origin != base)) {
        throw const GroupError('Davet aynı sunucudan gelmeli.');
      }
      final room = create ? randomId() : parts![1]!;
      final link = GroupLink(base, room, randomId(), title.text.trim());
      final clubs = widget.clubs;
      final existing = clubs.links[link.id];
      if (existing != null) {
        await clubs.select(existing);
      } else {
        // Verify secure storage before consuming a one-use invitation.
        await clubs.persist();
        await clubs.command(create ? 'create' : 'join', {
          'name': name.text.trim(),
          if (create) ...{
            'title': title.text.trim(),
            'key': key.text.trim(),
          } else
            'invite': parts![2],
        }, link: link);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) {
        setState(
          () => error = e is GroupError
              ? e.message
              : e is FormatException
              ? 'HTTPS sunucu adresini kontrol et.'
              : 'İşlem tamamlanamadı. Güvenli depoyu kontrol et.',
        );
      }
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !saving,
    child: AlertDialog(
      scrollable: true,
      title: Text(widget.create ? 'Grup oluştur' : 'Davetle katıl'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Yalnızca güvendiğin Mağdurs sunucusunu kullan. Cihazındaki geçmiş otomatik yüklenmez.',
          ),
          TextField(
            key: const Key('origin'),
            controller: origin,
            autocorrect: false,
            keyboardType: TextInputType.url,
            decoration: const InputDecoration(
              labelText: 'Sunucu adresi',
              hintText: 'https://…',
            ),
          ),
          if (widget.create)
            TextField(
              key: const Key('title'),
              controller: title,
              decoration: const InputDecoration(labelText: 'Grup adı'),
            ),
          TextField(
            key: const Key('alias'),
            controller: name,
            decoration: const InputDecoration(labelText: 'Oyuncu adı'),
          ),
          TextField(
            key: const Key('code'),
            controller: key,
            enableSuggestions: false,
            autocorrect: false,
            obscureText: true,
            decoration: InputDecoration(
              labelText: widget.create
                  ? 'Grup oluşturma kodu'
                  : 'Davet bağlantısı',
            ),
          ),
          if (error.isNotEmpty)
            Text(error, style: const TextStyle(color: Colors.red)),
        ],
      ),
      actions: [
        TextButton(
          onPressed: saving ? null : () => Navigator.pop(context),
          child: const Text('Vazgeç'),
        ),
        FilledButton(
          onPressed: saving ? null : submit,
          child: Text(
            saving
                ? 'Bekle…'
                : widget.create
                ? 'Oluştur'
                : 'Katıl',
          ),
        ),
      ],
    ),
  );
}
