extends Node2D

const WORLD_SIZE := Vector2(2400, 2400)
const EXTRACTION_POS := Vector2(2220, 1220)
const EXTRACTION_RADIUS := 92.0
const DAY_LENGTH := 210.0
const REQUIRED_DAYS := 2
const GRACE_DAYS := 1
const BASE_SPEED := 185.0
const INTERACT_DISTANCE := 72.0
const ATTACK_DISTANCE := 88.0
const CAMPFIRE_DISTANCE := 150.0
const EQUIPMENT_BUDGET := 7

const CHARACTERS := {
	"enduring": {
		"name": "Выносливый",
		"desc": "Быстрее идёт и меньше устаёт, но чаще нуждается в еде.",
		"sprite": "player_enduring",
		"speed": 1.1,
		"fatigue": 0.7,
		"hunger": 1.2,
		"thirst": 1.0,
		"health": 100.0,
		"combat": 0.0,
		"caution": 0.0,
		"vision": 1.0
	},
	"careful": {
		"name": "Осторожный",
		"desc": "Реже провоцирует студентов и лучше замечает ресурсы, но медленнее.",
		"sprite": "player_careful",
		"speed": 0.85,
		"fatigue": 1.0,
		"hunger": 1.0,
		"thirst": 1.0,
		"health": 100.0,
		"combat": 0.0,
		"caution": 0.2,
		"vision": 1.22
	},
	"strong": {
		"name": "Сильный",
		"desc": "Лучше отбивается и имеет больше здоровья, но быстрее теряет воду.",
		"sprite": "player_strong",
		"speed": 0.98,
		"fatigue": 1.0,
		"hunger": 1.0,
		"thirst": 1.2,
		"health": 125.0,
		"combat": 0.25,
		"caution": 0.0,
		"vision": 1.0
	}
}

const ITEMS := {
	"canteen": {"name": "Фляга", "cost": 2, "risk": 1, "effect": "Жажда падает медленнее"},
	"knife": {"name": "Нож", "cost": 3, "risk": 2, "effect": "Выше шанс отбиться"},
	"medkit": {"name": "Аптечка", "cost": 2, "risk": 1, "effect": "Стартовое лечение"},
	"backpack": {"name": "Лёгкий рюкзак", "cost": 2, "risk": 1, "effect": "Больше найденных припасов"},
	"multitool": {"name": "Дорогой мультитул", "cost": 5, "risk": 4, "effect": "Полезен при событиях"},
	"camouflage": {"name": "Камуфляж", "cost": 3, "risk": -1, "effect": "Ниже шанс быть замеченным"}
}

var rng := RandomNumberGenerator.new()
var textures := {}
var game_state := "menu"
var selected_character := "enduring"
var selected_items: Array[String] = []
var elapsed := 0.0
var survival := {}
var stats := {}
var player: Sprite2D
var player_velocity := Vector2.ZERO
var resources: Array[Dictionary] = []
var animals: Array[Dictionary] = []
var students: Array[Dictionary] = []
var campfires: Array[Node2D] = []
var shade_positions: Array[Vector2] = []
var camera: Camera2D
var ui: CanvasLayer
var overlay: ColorRect
var hud_root: Control
var message_label: Label
var stats_label: Label
var bars := {}
var touch_vector := Vector2.ZERO
var touch_interact := false
var touch_attack := false
var touch_fire := false
var touch_rest := false
var last_warning := 0.0


func _ready() -> void:
	rng.randomize()
	_load_textures()
	camera = Camera2D.new()
	camera.enabled = true
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 5.0
	add_child(camera)
	ui = CanvasLayer.new()
	add_child(ui)
	_build_menu()


func _process(delta: float) -> void:
	if game_state != "playing":
		return
	_update_game(delta)
	queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		if game_state == "playing":
			_show_pause()
		elif game_state in ["pause", "game_over", "victory"]:
			_build_menu()


func _draw() -> void:
	if game_state in ["menu", "character", "equipment"]:
		return
	_draw_world()


func _load_textures() -> void:
	var names := [
		"player_enduring", "player_careful", "player_strong", "student_hostile",
		"student_neutral", "animal_wolf", "animal_rabbit", "resource_water",
		"resource_food", "resource_heal", "campfire", "evac_beacon"
	]
	for name in names:
		textures[name] = load("res://assets/sprites/%s.png" % name)


func _clear_ui() -> void:
	for child in ui.get_children():
		child.queue_free()
	hud_root = null
	message_label = null
	bars.clear()


func _make_panel() -> PanelContainer:
	var panel := PanelContainer.new()
	panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	panel.add_theme_stylebox_override("panel", _style_box(Color(0.03, 0.06, 0.07, 0.92), Color(0.37, 0.68, 0.72, 0.35), 2, 0))
	ui.add_child(panel)
	return panel


func _build_menu() -> void:
	game_state = "menu"
	_clear_world()
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.custom_minimum_size = Vector2(720, 420)
	root.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_theme_constant_override("separation", 18)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-360, -210)

	var title := _label("TITS Survival", 46, Color(0.91, 0.98, 0.94), HORIZONTAL_ALIGNMENT_CENTER)
	root.add_child(title)
	root.add_child(_label("Выживание до эвакуации: жара, голод, жажда, ночёвки и конфликтные встречи.", 18, Color(0.73, 0.86, 0.84), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_button("Новая игра", Callable(self, "_build_character_select"), 240))
	root.add_child(_button("Управление", Callable(self, "_show_controls"), 240))
	root.add_child(_label("WASD / стрелки — движение  E — взаимодействие  F — атака  C — костёр  Space — отдых", 14, Color(0.55, 0.68, 0.65), HORIZONTAL_ALIGNMENT_CENTER))


func _show_controls() -> void:
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.custom_minimum_size = Vector2(760, 430)
	root.add_theme_constant_override("separation", 14)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-380, -215)
	root.add_child(_label("Управление", 36, Color(0.92, 0.98, 0.95), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_label("Двигайся к восточной зоне эвакуации, но не спеши: днём перегрев, ночью безопаснее отдыхать у костра.", 17, Color(0.73, 0.86, 0.84), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_label("E собирает припасы и помогает студентам. F отбивает угрозу. C ставит костёр рядом. Space ускоряет отдых.", 17, Color(0.73, 0.86, 0.84), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_button("Назад", Callable(self, "_build_menu"), 220))


func _build_character_select() -> void:
	game_state = "character"
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 18)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-520, -270)
	root.custom_minimum_size = Vector2(1040, 540)
	root.add_child(_label("Выбери персонажа", 34, Color(0.94, 0.99, 0.95), HORIZONTAL_ALIGNMENT_CENTER))
	var cards := HBoxContainer.new()
	cards.add_theme_constant_override("separation", 14)
	root.add_child(cards)
	for id in CHARACTERS.keys():
		cards.add_child(_character_card(id))
	root.add_child(_button("Назад", Callable(self, "_build_menu"), 220))


func _character_card(id: String) -> PanelContainer:
	var character: Dictionary = CHARACTERS[id]
	var card := PanelContainer.new()
	card.custom_minimum_size = Vector2(330, 410)
	card.add_theme_stylebox_override("panel", _style_box(Color(0.08, 0.13, 0.13, 0.96), Color(0.45, 0.78, 0.7, 0.28), 1, 8))
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	card.add_child(box)
	var icon := TextureRect.new()
	icon.texture = textures[character["sprite"]]
	icon.custom_minimum_size = Vector2(210, 210)
	icon.expand_mode = TextureRect.EXPAND_FIT_WIDTH_PROPORTIONAL
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	box.add_child(icon)
	box.add_child(_label(character["name"], 24, Color(0.94, 0.99, 0.96), HORIZONTAL_ALIGNMENT_CENTER))
	box.add_child(_label(character["desc"], 15, Color(0.70, 0.83, 0.80), HORIZONTAL_ALIGNMENT_CENTER, true))
	box.add_child(_button("Выбрать", Callable(self, "_select_character").bind(id), 190))
	return card


func _select_character(id: String) -> void:
	selected_character = id
	selected_items.clear()
	_build_equipment_select()


func _build_equipment_select() -> void:
	game_state = "equipment"
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 12)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-500, -300)
	root.custom_minimum_size = Vector2(1000, 600)
	root.add_child(_label("Снаряжение", 34, Color(0.94, 0.99, 0.95), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_label("Бюджет: %d / %d   Риск досмотра: %d" % [_item_cost(), EQUIPMENT_BUDGET, _item_risk()], 18, Color(0.80, 0.91, 0.87), HORIZONTAL_ALIGNMENT_CENTER))
	for id in ITEMS.keys():
		var item: Dictionary = ITEMS[id]
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 10)
		var check := CheckBox.new()
		check.button_pressed = selected_items.has(id)
		check.text = "%s  (%d)" % [item["name"], item["cost"]]
		check.add_theme_font_size_override("font_size", 17)
		check.toggled.connect(Callable(self, "_toggle_item").bind(id))
		row.add_child(check)
		row.add_child(_label(item["effect"], 15, Color(0.64, 0.79, 0.75), HORIZONTAL_ALIGNMENT_LEFT, true))
		root.add_child(row)
	var start := _button("Начать", Callable(self, "_start_game"), 220)
	start.disabled = _item_cost() > EQUIPMENT_BUDGET
	root.add_child(start)
	root.add_child(_button("Назад", Callable(self, "_build_character_select"), 220))


func _toggle_item(on: bool, id: String) -> void:
	if on and not selected_items.has(id):
		selected_items.append(id)
	elif not on:
		selected_items.erase(id)
	_build_equipment_select()


func _item_cost() -> int:
	var total := 0
	for id in selected_items:
		total += ITEMS[id]["cost"]
	return total


func _item_risk() -> int:
	var total := 0
	for id in selected_items:
		total += ITEMS[id]["risk"]
	return total


func _start_game() -> void:
	if _item_cost() > EQUIPMENT_BUDGET:
		return
	game_state = "playing"
	_clear_ui()
	_clear_world()
	_init_run()
	_spawn_world()
	_build_hud()
	queue_redraw()


func _init_run() -> void:
	var character: Dictionary = CHARACTERS[selected_character]
	elapsed = 0.0
	last_warning = 0.0
	stats = {"resources": 0, "attacks": 0, "animals": 0, "campfires": 0}
	survival = {
		"health": character["health"],
		"max_health": character["health"],
		"hunger": 15.0,
		"thirst": 18.0,
		"fatigue": 8.0,
		"heat": 12.0
	}
	if selected_items.has("medkit"):
		survival["health"] = min(survival["max_health"], survival["health"] + 18.0)


func _spawn_world() -> void:
	shade_positions.clear()
	for i in range(34):
		shade_positions.append(Vector2(rng.randf_range(150, WORLD_SIZE.x - 150), rng.randf_range(160, WORLD_SIZE.y - 160)))
	player = _sprite(CHARACTERS[selected_character]["sprite"], Vector2(160, WORLD_SIZE.y * 0.52), 0.62)
	player.z_index = 50
	add_child(player)
	camera.position = player.position
	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = int(WORLD_SIZE.x)
	camera.limit_bottom = int(WORLD_SIZE.y)

	resources.clear()
	var kinds := ["water", "food", "heal"]
	for i in range(54):
		var kind: String = kinds[rng.randi_range(0, kinds.size() - 1)]
		var node := _sprite(_resource_texture(kind), _random_world_pos(), 0.45)
		node.z_index = int(node.position.y)
		add_child(node)
		resources.append({"node": node, "kind": kind, "amount": rng.randi_range(14, 28)})

	animals.clear()
	for i in range(13):
		_spawn_animal(i % 4 == 0)
	students.clear()
	for i in range(9):
		_spawn_student(i % 3 == 0)


func _spawn_animal(passive: bool) -> void:
	var sprite := _sprite("animal_rabbit" if passive else "animal_wolf", _random_world_pos(), 0.42 if passive else 0.5)
	sprite.z_index = int(sprite.position.y)
	add_child(sprite)
	animals.append({"node": sprite, "passive": passive, "health": 1 if passive else 2, "cooldown": 0.0})


func _spawn_student(neutral: bool) -> void:
	var sprite := _sprite("student_neutral" if neutral else "student_hostile", _random_world_pos(), 0.52)
	sprite.z_index = int(sprite.position.y)
	add_child(sprite)
	students.append({"node": sprite, "neutral": neutral, "helped": false, "dir": Vector2.RIGHT.rotated(rng.randf_range(0, TAU))})


func _random_world_pos() -> Vector2:
	return Vector2(rng.randf_range(260, WORLD_SIZE.x - 220), rng.randf_range(140, WORLD_SIZE.y - 180))


func _update_game(delta: float) -> void:
	var move := Input.get_vector("move_left", "move_right", "move_up", "move_down") + touch_vector
	if move.length() > 1.0:
		move = move.normalized()
	var resting := Input.is_action_pressed("rest") or touch_rest
	var sleeping := resting and _near_campfire()
	var moving := move.length() > 0.02
	var time_scale := 0.35
	if sleeping:
		time_scale = 18.0
	elif moving:
		time_scale = 7.0
	elif resting:
		time_scale = 4.0
	elapsed += delta * time_scale
	_update_survival(delta * time_scale, moving, resting, sleeping)
	var fatigue := float(survival["fatigue"])
	var tired_factor := 0.45 if fatigue > 85.0 else (0.72 if fatigue > 70.0 else 1.0)
	var speed := BASE_SPEED * CHARACTERS[selected_character]["speed"] * tired_factor
	player_velocity = move * speed
	player.position = (player.position + player_velocity * delta).clamp(Vector2(34, 34), WORLD_SIZE - Vector2(34, 34))
	player.z_index = int(player.position.y)
	camera.position = player.position
	_update_entities(delta)
	_update_hud()

	if Input.is_action_just_pressed("interact") or touch_interact:
		touch_interact = false
		_interact()
	if Input.is_action_just_pressed("attack") or touch_attack:
		touch_attack = false
		_attack()
	if Input.is_action_just_pressed("campfire") or touch_fire:
		touch_fire = false
		_build_campfire()

	if survival["health"] <= 0.0:
		_finish_game(false, _death_reason())
	elif _extraction_status() == "missed":
		_finish_game(false, "Окно эвакуации закрыто.")
	elif player.position.distance_to(EXTRACTION_POS) <= EXTRACTION_RADIUS and _extraction_status() == "active":
		_finish_game(true, "Ты добрался до маяка вовремя.")


func _update_survival(dt: float, moving: bool, resting: bool, sleeping: bool) -> void:
	var character: Dictionary = CHARACTERS[selected_character]
	var in_shade := _in_shade()
	var night := _is_night()
	var thirst_drain := (0.38 if night else 0.68) * character["thirst"]
	if selected_items.has("canteen"):
		thirst_drain *= 0.72
	survival["thirst"] = clamp(survival["thirst"] + thirst_drain * dt / 18.0, 0.0, 100.0)
	survival["hunger"] = clamp(survival["hunger"] + 0.46 * character["hunger"] * dt / 18.0, 0.0, 100.0)
	if sleeping:
		survival["fatigue"] = max(0.0, survival["fatigue"] - 34.0 * dt / 18.0)
	elif resting:
		survival["fatigue"] = max(0.0, survival["fatigue"] - 1.72 * dt / 8.0)
	elif moving:
		survival["fatigue"] = clamp(survival["fatigue"] + 0.57 * character["fatigue"] * dt / 9.0, 0.0, 100.0)
	else:
		survival["fatigue"] = max(0.0, survival["fatigue"] - 1.4 * dt / 12.0)
	if night:
		survival["heat"] = max(0.0, survival["heat"] - 0.55 * dt / 8.0)
	elif in_shade:
		survival["heat"] = max(0.0, survival["heat"] - 0.85 * dt / 8.0)
	else:
		survival["heat"] = clamp(survival["heat"] + 0.34 * dt / 8.0, 0.0, 100.0)

	var damage := 0.0
	if survival["hunger"] >= 100.0:
		damage += 1.8
	if survival["thirst"] >= 100.0:
		damage += 3.4
	if survival["heat"] >= 100.0:
		damage += 2.4
	if survival["fatigue"] >= 100.0:
		damage += 1.2
	if damage > 0.0:
		survival["health"] = max(0.0, survival["health"] - damage * dt / 16.0)
	_show_context_warning()


func _show_context_warning() -> void:
	if elapsed < last_warning + 10.0 or message_label == null:
		return
	var text := ""
	if survival["thirst"] > 82.0:
		text = "Жажда критична. Ищи воду."
	elif survival["hunger"] > 82.0:
		text = "Голод давит. Нужна еда."
	elif survival["heat"] > 82.0:
		text = "Перегрев. Тень или ночь помогут."
	elif survival["fatigue"] > 82.0:
		text = "Усталость на пределе. Отдохни."
	elif player.position.x < 600.0 and elapsed > 25.0:
		text = "Эвакуация далеко на востоке."
	if text != "":
		_message(text)
		last_warning = elapsed


func _update_entities(delta: float) -> void:
	for animal in animals:
		var node: Sprite2D = animal["node"]
		if not is_instance_valid(node):
			continue
		var to_player := player.position - node.position
		var dist := to_player.length()
		var dir := Vector2.ZERO
		if animal["passive"]:
			dir = -to_player.normalized() if dist < 180.0 else Vector2.RIGHT.rotated(elapsed * 0.25 + node.position.x)
			node.position += dir * 58.0 * delta
		else:
			if dist < 460.0:
				dir = to_player.normalized()
				node.position += dir * 108.0 * delta
			if dist < 38.0 and float(animal["cooldown"]) <= 0.0:
				var mitigation := 0.72 if selected_items.has("camouflage") else 1.0
				survival["health"] = max(0.0, survival["health"] - 9.0 * mitigation)
				animal["cooldown"] = 1.2
				stats["attacks"] += 1
				_message("Угроза ранила тебя. F — отбиться.")
		animal["cooldown"] = max(0.0, float(animal["cooldown"]) - delta)
		node.position = node.position.clamp(Vector2(34, 34), WORLD_SIZE - Vector2(34, 34))
		node.z_index = int(node.position.y)

	for student in students:
		var node: Sprite2D = student["node"]
		if not is_instance_valid(node):
			continue
		if student["helped"]:
			continue
		var to_player := player.position - node.position
		var dist := to_player.length()
		if not student["neutral"] and dist < 300.0:
			var caution := CHARACTERS[selected_character]["caution"] + (0.2 if selected_items.has("camouflage") else 0.0)
			if rng.randf() > caution:
				node.position += to_player.normalized() * 58.0 * delta
		else:
			node.position += student["dir"] * 22.0 * delta
		if dist < 36.0 and not student["neutral"]:
			survival["fatigue"] = clamp(survival["fatigue"] + 5.0 * delta, 0.0, 100.0)
		node.position = node.position.clamp(Vector2(34, 34), WORLD_SIZE - Vector2(34, 34))
		node.z_index = int(node.position.y)


func _interact() -> void:
	var nearest := _nearest_resource()
	if nearest.size() > 0:
		var kind: String = nearest["kind"]
		var amount := float(nearest["amount"])
		if selected_items.has("backpack"):
			amount *= 1.25
		if kind == "water":
			survival["thirst"] = max(0.0, survival["thirst"] - amount)
			_message("Вода пополнила силы.")
		elif kind == "food":
			survival["hunger"] = max(0.0, survival["hunger"] - amount)
			_message("Еда снижает голод.")
		else:
			survival["health"] = min(survival["max_health"], survival["health"] + amount)
			_message("Лекарственные растения помогли.")
		stats["resources"] += 1
		var node: Node = nearest["node"]
		resources.erase(nearest)
		node.queue_free()
		return
	for student in students:
		var node: Sprite2D = student["node"]
		if is_instance_valid(node) and not student["helped"] and player.position.distance_to(node.position) <= INTERACT_DISTANCE:
			student["helped"] = true
			node.modulate = Color(0.75, 1.0, 0.86)
			survival["fatigue"] = max(0.0, survival["fatigue"] - 10.0)
			_message("Студент подсказал короткий путь и ушёл в укрытие.")
			return
	if player.position.distance_to(EXTRACTION_POS) <= EXTRACTION_RADIUS:
		if _extraction_status() == "active":
			_finish_game(true, "Эвакуация приняла сигнал.")
		else:
			_message("Маяк найден, но окно эвакуации ещё не открылось.")
	else:
		_message("Рядом нет объекта для взаимодействия.")


func _attack() -> void:
	var target := {}
	var target_group := ""
	var best := ATTACK_DISTANCE
	for animal in animals:
		var node: Sprite2D = animal["node"]
		if is_instance_valid(node):
			var dist := player.position.distance_to(node.position)
			if dist < best:
				best = dist
				target = animal
				target_group = "animal"
	for student in students:
		var node: Sprite2D = student["node"]
		if is_instance_valid(node) and not student["helped"] and not student["neutral"]:
			var dist := player.position.distance_to(node.position)
			if dist < best:
				best = dist
				target = student
				target_group = "student"
	if target.is_empty():
		_message("Цели рядом нет.")
		return
	stats["attacks"] += 1
	var chance := 0.48 + CHARACTERS[selected_character]["combat"] + (0.22 if selected_items.has("knife") else 0.0)
	if selected_items.has("multitool"):
		chance += 0.08
	if rng.randf() <= chance:
		var node: Sprite2D = target["node"]
		if target_group == "animal":
			stats["animals"] += 1
			animals.erase(target)
			if target["passive"]:
				survival["hunger"] = max(0.0, survival["hunger"] - 12.0)
			node.queue_free()
			_message("Угроза устранена.")
		else:
			target["helped"] = true
			node.modulate = Color(0.55, 0.62, 0.68, 0.88)
			_message("Конфликт погашен.")
	else:
		survival["health"] = max(0.0, survival["health"] - 7.0)
		_message("Атака сорвалась. Ты получил урон.")


func _build_campfire() -> void:
	if not _near_shade() and player.position.distance_to(EXTRACTION_POS) > CAMPFIRE_DISTANCE:
		_message("Костёр лучше ставить у укрытия или маяка.")
		return
	var fire := _sprite("campfire", player.position + Vector2(22, 18), 0.42)
	fire.z_index = int(fire.position.y)
	add_child(fire)
	campfires.append(fire)
	stats["campfires"] += 1
	survival["fatigue"] = max(0.0, survival["fatigue"] - 6.0)
	_message("Костёр готов. Удерживай Space рядом, чтобы спать быстрее.")


func _nearest_resource() -> Dictionary:
	var best := INTERACT_DISTANCE * CHARACTERS[selected_character]["vision"]
	var found := {}
	for res in resources:
		var node: Sprite2D = res["node"]
		if is_instance_valid(node):
			var dist := player.position.distance_to(node.position)
			if dist < best:
				best = dist
				found = res
	return found


func _near_campfire() -> bool:
	for fire in campfires:
		if is_instance_valid(fire) and player.position.distance_to(fire.position) <= 126.0:
			return true
	return false


func _near_shade() -> bool:
	for pos in shade_positions:
		if player.position.distance_to(pos) <= CAMPFIRE_DISTANCE:
			return true
	return false


func _in_shade() -> bool:
	for pos in shade_positions:
		if player.position.distance_to(pos) <= 82.0:
			return true
	return _near_campfire()


func _is_night() -> bool:
	var hour := fmod(elapsed, DAY_LENGTH) / DAY_LENGTH * 24.0
	return hour >= 20.0 or hour < 6.0


func _extraction_status() -> String:
	var open_time := DAY_LENGTH * REQUIRED_DAYS
	var close_time := DAY_LENGTH * (REQUIRED_DAYS + GRACE_DAYS)
	if elapsed < open_time:
		return "waiting"
	if elapsed <= close_time:
		return "active"
	return "missed"


func _death_reason() -> String:
	if survival["thirst"] >= 100.0:
		return "Обезвоживание оказалось сильнее."
	if survival["hunger"] >= 100.0:
		return "Голод сорвал марш."
	if survival["heat"] >= 100.0:
		return "Перегрев стал критичным."
	if survival["fatigue"] >= 100.0:
		return "Усталость сломала темп."
	return "Ты не пережил столкновения."


func _finish_game(success: bool, reason: String) -> void:
	game_state = "victory" if success else "game_over"
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 14)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-360, -240)
	root.custom_minimum_size = Vector2(720, 480)
	root.add_child(_label("Эвакуация успешна" if success else "Попытка провалена", 36, Color(0.94, 0.99, 0.95), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_label(reason, 18, Color(0.76, 0.89, 0.84), HORIZONTAL_ALIGNMENT_CENTER, true))
	root.add_child(_label("День: %d   Ресурсы: %d   Атаки: %d   Костры: %d" % [_day(), stats["resources"], stats["attacks"], stats["campfires"]], 17, Color(0.70, 0.83, 0.80), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_button("Сыграть ещё", Callable(self, "_build_character_select"), 220))
	root.add_child(_button("Меню", Callable(self, "_build_menu"), 220))


func _show_pause() -> void:
	game_state = "pause"
	_clear_ui()
	var panel := _make_panel()
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 14)
	panel.add_child(root)
	root.set_anchors_preset(Control.PRESET_CENTER)
	root.position = Vector2(-280, -170)
	root.custom_minimum_size = Vector2(560, 340)
	root.add_child(_label("Пауза", 34, Color(0.94, 0.99, 0.95), HORIZONTAL_ALIGNMENT_CENTER))
	root.add_child(_button("Продолжить", Callable(self, "_resume_game"), 220))
	root.add_child(_button("Меню", Callable(self, "_build_menu"), 220))


func _resume_game() -> void:
	game_state = "playing"
	_clear_ui()
	_build_hud()


func _clear_world() -> void:
	for child in get_children():
		if child != camera and child != ui:
			child.queue_free()
	resources.clear()
	animals.clear()
	students.clear()
	campfires.clear()
	player = null


func _build_hud() -> void:
	hud_root = Control.new()
	hud_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.add_child(hud_root)
	var top := HBoxContainer.new()
	top.position = Vector2(16, 14)
	top.add_theme_constant_override("separation", 8)
	hud_root.add_child(top)
	for key in ["health", "hunger", "thirst", "fatigue", "heat"]:
		var box := VBoxContainer.new()
		box.custom_minimum_size = Vector2(156, 46)
		box.add_child(_label(_bar_name(key), 12, Color(0.76, 0.86, 0.83), HORIZONTAL_ALIGNMENT_LEFT))
		var bar := ProgressBar.new()
		bar.custom_minimum_size = Vector2(150, 16)
		bar.min_value = 0
		bar.max_value = 100
		box.add_child(bar)
		bars[key] = bar
		top.add_child(box)
	stats_label = _label("", 15, Color(0.90, 0.97, 0.94), HORIZONTAL_ALIGNMENT_RIGHT)
	stats_label.position = Vector2(850, 16)
	stats_label.custom_minimum_size = Vector2(400, 54)
	hud_root.add_child(stats_label)
	message_label = _label("E — взаимодействие, F — атака, C — костёр, Space — отдых", 17, Color(0.95, 0.99, 0.92), HORIZONTAL_ALIGNMENT_CENTER)
	message_label.position = Vector2(260, 650)
	message_label.custom_minimum_size = Vector2(760, 38)
	hud_root.add_child(message_label)
	overlay = ColorRect.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.z_index = -100
	hud_root.add_child(overlay)
	_build_touch_controls()


func _build_touch_controls() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud_root.add_child(root)
	var buttons := [
		["←", Vector2(24, 566), "_touch_left"],
		["→", Vector2(124, 566), "_touch_right"],
		["↑", Vector2(74, 512), "_touch_up"],
		["↓", Vector2(74, 620), "_touch_down"],
		["E", Vector2(1110, 604), "_touch_interact"],
		["F", Vector2(1190, 548), "_touch_attack"],
		["C", Vector2(1030, 548), "_touch_fire"],
		["Z", Vector2(1190, 632), "_touch_rest"]
	]
	for def in buttons:
		var b := Button.new()
		b.text = def[0]
		b.position = def[1]
		b.custom_minimum_size = Vector2(64, 48)
		b.modulate = Color(1, 1, 1, 0.78)
		root.add_child(b)
		b.button_down.connect(Callable(self, def[2]).bind(true))
		b.button_up.connect(Callable(self, def[2]).bind(false))


func _touch_left(on: bool) -> void:
	touch_vector.x = -1.0 if on else 0.0


func _touch_right(on: bool) -> void:
	touch_vector.x = 1.0 if on else 0.0


func _touch_up(on: bool) -> void:
	touch_vector.y = -1.0 if on else 0.0


func _touch_down(on: bool) -> void:
	touch_vector.y = 1.0 if on else 0.0


func _touch_interact(on: bool) -> void:
	if on:
		touch_interact = true


func _touch_attack(on: bool) -> void:
	if on:
		touch_attack = true


func _touch_fire(on: bool) -> void:
	if on:
		touch_fire = true


func _touch_rest(on: bool) -> void:
	touch_rest = on


func _update_hud() -> void:
	if hud_root == null:
		return
	bars["health"].value = survival["health"] / survival["max_health"] * 100.0
	bars["hunger"].value = survival["hunger"]
	bars["thirst"].value = survival["thirst"]
	bars["fatigue"].value = survival["fatigue"]
	bars["heat"].value = survival["heat"]
	var status := _extraction_status()
	var extraction_text := "Эвакуация: ждём %02d:%02d" % _time_until_open()
	if status == "active":
		extraction_text = "Эвакуация активна: иди к маяку"
	elif status == "missed":
		extraction_text = "Эвакуация закрыта"
	stats_label.text = "День %d  %02d:00\n%s\nРесурсы %d  Костры %d" % [_day(), _hour(), extraction_text, stats["resources"], stats["campfires"]]
	var darkness := 0.0
	if _is_night():
		darkness = 0.36
	elif survival["heat"] > 80.0:
		darkness = 0.10
	overlay.color = Color(0.02, 0.06, 0.10, darkness)


func _message(text: String) -> void:
	if message_label:
		message_label.text = text


func _bar_name(key: String) -> String:
	return {"health": "Здоровье", "hunger": "Голод", "thirst": "Жажда", "fatigue": "Усталость", "heat": "Жара"}[key]


func _time_until_open() -> Array:
	var remain := max(0.0, DAY_LENGTH * REQUIRED_DAYS - elapsed)
	var hours := int(remain / DAY_LENGTH * 24.0)
	var mins := int(fmod(remain / DAY_LENGTH * 24.0, 1.0) * 60.0)
	return [hours, mins]


func _day() -> int:
	return int(elapsed / DAY_LENGTH) + 1


func _hour() -> int:
	return int(fmod(elapsed, DAY_LENGTH) / DAY_LENGTH * 24.0)


func _resource_texture(kind: String) -> String:
	if kind == "water":
		return "resource_water"
	if kind == "food":
		return "resource_food"
	return "resource_heal"


func _sprite(texture_name: String, pos: Vector2, scale_value: float) -> Sprite2D:
	var s := Sprite2D.new()
	s.texture = textures[texture_name]
	s.position = pos
	s.scale = Vector2.ONE * scale_value
	return s


func _draw_world() -> void:
	draw_rect(Rect2(Vector2.ZERO, WORLD_SIZE), Color(0.38, 0.55, 0.34))
	for x in range(0, int(WORLD_SIZE.x), 96):
		for y in range(0, int(WORLD_SIZE.y), 96):
			var tint := Color(0.32 + 0.04 * sin(x * 0.03), 0.48 + 0.04 * cos(y * 0.02), 0.30, 0.28)
			draw_rect(Rect2(x, y, 96, 96), tint)
	for i in range(22):
		var p := Vector2((i * 311) % int(WORLD_SIZE.x), (i * 197 + 120) % int(WORLD_SIZE.y))
		draw_circle(p, 76.0 + float(i % 5) * 15.0, Color(0.20, 0.38, 0.25, 0.32))
	for i in range(13):
		var p := Vector2((i * 421 + 660) % int(WORLD_SIZE.x), (i * 269 + 90) % int(WORLD_SIZE.y))
		draw_circle(p, 92.0, Color(0.70, 0.62, 0.36, 0.32))
	_draw_stream()
	for pos in shade_positions:
		draw_circle(pos + Vector2(0, 24), 46.0, Color(0.04, 0.10, 0.07, 0.22))
		draw_rect(Rect2(pos + Vector2(-5, 2), Vector2(10, 58)), Color(0.36, 0.25, 0.12))
		draw_circle(pos + Vector2(0, -10), 44.0, Color(0.13, 0.42, 0.23, 0.90))
		draw_circle(pos + Vector2(-26, 4), 28.0, Color(0.18, 0.52, 0.29, 0.82))
		draw_circle(pos + Vector2(28, 7), 31.0, Color(0.15, 0.46, 0.25, 0.82))
	draw_circle(EXTRACTION_POS, EXTRACTION_RADIUS, Color(0.24, 0.84, 1.0, 0.16))
	draw_arc(EXTRACTION_POS, EXTRACTION_RADIUS, 0, TAU, 96, Color(0.52, 0.94, 1.0, 0.9), 3.0)
	if textures.has("evac_beacon"):
		draw_texture_rect(textures["evac_beacon"], Rect2(EXTRACTION_POS + Vector2(-42, -108), Vector2(84, 110)), false)


func _draw_stream() -> void:
	var points := PackedVector2Array([
		Vector2(360, 0),
		Vector2(480, 430),
		Vector2(420, 820),
		Vector2(570, 1480),
		Vector2(500, WORLD_SIZE.y)
	])
	for i in range(points.size() - 1):
		draw_line(points[i], points[i + 1], Color(0.10, 0.53, 0.88, 0.72), 34.0)
		draw_line(points[i], points[i + 1], Color(0.82, 0.96, 1.0, 0.42), 7.0)


func _button(text: String, callback: Callable, width: int) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(width, 44)
	b.add_theme_font_size_override("font_size", 18)
	b.add_theme_stylebox_override("normal", _style_box(Color(0.12, 0.42, 0.39, 0.96), Color(0.56, 0.91, 0.78, 0.55), 1, 7))
	b.add_theme_stylebox_override("hover", _style_box(Color(0.16, 0.56, 0.49, 0.98), Color(0.74, 1.0, 0.86, 0.72), 1, 7))
	b.pressed.connect(callback)
	return b


func _label(text: String, size: int, color: Color, align: HorizontalAlignment, wrap := false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.horizontal_alignment = align
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART if wrap else TextServer.AUTOWRAP_OFF
	l.custom_minimum_size = Vector2(680, 0) if wrap else Vector2.ZERO
	return l


func _style_box(fill: Color, border: Color, border_width: int, radius: int) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = fill
	box.border_color = border
	box.border_width_left = border_width
	box.border_width_right = border_width
	box.border_width_top = border_width
	box.border_width_bottom = border_width
	box.corner_radius_top_left = radius
	box.corner_radius_top_right = radius
	box.corner_radius_bottom_left = radius
	box.corner_radius_bottom_right = radius
	box.content_margin_left = 18
	box.content_margin_right = 18
	box.content_margin_top = 14
	box.content_margin_bottom = 14
	return box
