package io.github.rlinv1.hireloop.android.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import io.github.rlinv1.hireloop.android.Logos
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.foundation.Image
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.core.AppContract
import io.github.rlinv1.hireloop.core.Choice
import io.github.rlinv1.hireloop.core.JobFilter
import io.github.rlinv1.hireloop.core.DeckFilters
import io.github.rlinv1.hireloop.core.DragPoint
import io.github.rlinv1.hireloop.core.Pay
import io.github.rlinv1.hireloop.core.FilterChoices
import io.github.rlinv1.hireloop.android.FilterOptions
import io.github.rlinv1.hireloop.core.JobCard
import io.github.rlinv1.hireloop.core.JobFormat
import io.github.rlinv1.hireloop.core.Swipe
import io.github.rlinv1.hireloop.core.SwipeDeck
import io.github.rlinv1.hireloop.core.SwipeGesture
import kotlinx.coroutines.launch
import kotlin.math.abs

@Composable
fun SwipeScreen(model: AppViewModel, deck: SwipeDeck) {
    val state by deck.state.collectAsStateWithLifecycle()
    val postedWithin by model.postedWithin.collectAsStateWithLifecycle()
    val filters by model.filters.collectAsStateWithLifecycle()
    val contract by model.contract.collectAsStateWithLifecycle()
    val filterCount = filters.count(contract)
    var editingFilters by remember { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }
    // A button press flings the top card the same way a drag does. It names the card it was
    // pressed for, so a press that lands as that card leaves can't fling the next one too.
    var fling by remember { mutableStateOf<Pair<String, Swipe>?>(null) }
    val top = state.cards.firstOrNull()
    val flying = fling?.takeIf { it.first == top?.id }?.second
    // The deck as it is now, not as last drawn: a press just after a swipe is for the card under it.
    fun press(direction: Swipe) {
        fling = deck.state.value.cards.firstOrNull()?.let { it.id to direction }
    }

    LaunchedEffect(state.message) {
        val message = state.message ?: return@LaunchedEffect
        snackbar.showSnackbar(message)
        model.clearDeckMessage()
    }

    CompositionLocalProvider(LocalLogos provides model.logos) {
        Box(Modifier.fillMaxSize()) {
            Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
                Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Your matches", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    if (state.queuedCount > 0) {
                        Text(
                            "${state.queuedCount} queued",
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
                // The Jobs page's Date Posted: none picked is the whole two weeks the server lists.
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(bottom = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = filterCount > 0,
                        onClick = { editingFilters = true },
                        label = { Text(if (filterCount > 0) "Filters · $filterCount" else "Filters") },
                        modifier = Modifier.testTag("deck-filters"),
                    )
                    contract.datePosted.forEach { (days, label) ->
                        FilterChip(
                            selected = postedWithin == days,
                            onClick = { model.setPostedWithin(if (postedWithin == days) null else days) },
                            label = { Text(label) },
                        )
                    }
                }
                Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                    val cards = state.cards
                    when {
                        // Swipes still on their way refill the deck when they land.
                        cards.isEmpty() && (state.loading || state.writing > 0) -> CircularProgressIndicator()
                        cards.isEmpty() -> EmptyDeck(
                            state.exhausted,
                            filtered = filterCount > 0 || postedWithin != null,
                            loadError = state.loadError,
                        ) { model.reloadDeck() }
                        else -> {
                            cards.getOrNull(1)?.let { next ->
                                key(next.id) {
                                    // Under the top card, so TalkBack reads only the top one.
                                    JobCardView(
                                        next,
                                        contract,
                                        Modifier.fillMaxSize().graphicsLayer { scaleX = 0.95f; scaleY = 0.95f; translationY = 24f }.clearAndSetSemantics {},
                                    )
                                }
                            }
                            // A card put back on top (a failed swipe, Undo) is a new draw, in the middle.
                            key(cards.first().id, state.returns) {
                                SwipeableCard(
                                    card = cards.first(),
                                    contract = contract,
                                    fling = flying,
                                    onSwiped = { direction ->
                                        fling = null
                                        model.swipe(direction)
                                    },
                                )
                            }
                        }
                    }
                }
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 16.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    val enabled = top != null && flying == null
                    FilledIconButton(
                        onClick = { press(Swipe.LEFT) },
                        enabled = enabled,
                        modifier = Modifier.size(64.dp),
                        colors = IconButtonDefaults.filledIconButtonColors(containerColor = Brand.Panel, contentColor = Brand.Skip),
                    ) { Icon(Icons.Filled.Close, contentDescription = "Skip this job", modifier = Modifier.size(32.dp)) }
                    TextButton(onClick = { model.undo() }, enabled = state.undo != null) { Text("Undo") }
                    FilledIconButton(
                        onClick = { press(Swipe.RIGHT) },
                        enabled = enabled,
                        modifier = Modifier.size(64.dp),
                        colors = IconButtonDefaults.filledIconButtonColors(containerColor = Brand.Mint, contentColor = Color.White),
                    ) { Icon(Icons.Filled.Check, contentDescription = "Add to the auto-apply queue", modifier = Modifier.size(32.dp)) }
                }
            }
            SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).padding(bottom = 96.dp))
        }
    }
    if (editingFilters) {
        val options by model.filterOptions.collectAsStateWithLifecycle()
        LaunchedEffect(Unit) { model.loadFilterOptions() }
        FiltersDialog(
            contract = contract,
            current = filters,
            options = options,
            onRetry = { model.loadFilterOptions() },
            onDone = {
                editingFilters = false
                model.setFilters(it)
            },
            onDismiss = { editingFilters = false },
        )
    }
}

/** The Jobs page's All Filters, for the deck: every filter the shared list has (docs/app-parity.md), in its order. */
@Composable
private fun FiltersDialog(
    contract: AppContract,
    current: DeckFilters,
    options: FilterOptions,
    onRetry: () -> Unit,
    onDone: (DeckFilters) -> Unit,
    onDismiss: () -> Unit,
) {
    var picked by remember(current) { mutableStateOf(current) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Filters") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                when {
                    options.loading -> Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                        Spacer(Modifier.width(8.dp))
                        Text("Loading places, roles and start dates…", color = Brand.Muted)
                    }
                    options.error != null -> Column {
                        Text("Couldn't load places, roles and start dates. ${options.error}", color = Brand.Muted)
                        TextButton(onClick = onRetry) { Text("Try again") }
                    }
                }
                contract.deckFilters.forEach { filter ->
                    key(filter.id) {
                        FilterFields(filter, picked, options) { picked = it.kept(contract) }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = { onDone(picked) }) { Text("Show matches") } },
        dismissButton = {
            TextButton(
                onClick = { onDone(DeckFilters()) },
                enabled = picked.count(contract) > 0 || current.count(contract) > 0,
            ) { Text("Clear all") }
        },
    )
}

@Composable
private fun FilterFields(filter: JobFilter, picked: DeckFilters, options: FilterOptions, onChange: (DeckFilters) -> Unit) {
    val on = picked[filter.param]
    val set = { values: Set<String> -> onChange(picked.with(filter.param, values)) }
    val list = filter.optionsFrom
    when {
        filter.kind == JobFilter.PAY -> SalaryGroup(filter, picked, onChange)
        filter.kind == JobFilter.TYPED -> TypedGroup(filter, on, set)
        list == JobFilter.SEASONS && options.loaded && options.lists[list].isNullOrEmpty() && on.isEmpty() ->
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(filter.title, fontWeight = FontWeight.SemiBold)
                Text("No start dates in the feed yet.", color = Brand.Muted)
            }
        list != null -> LongFilterGroup(filter.title, options.lists[list].orEmpty(), on, filter.max ?: Int.MAX_VALUE, set)
        filter.kind == JobFilter.ONE -> FilterGroup(filter.title, filter.options, on) { set(it - on) }
        else -> FilterGroup(filter.title, filter.options, on, set)
    }
}

/** A group that can run long (Location, Role): the busiest choices, then Show all. Hidden while it has nothing to show. */
@Composable
private fun LongFilterGroup(
    title: String,
    options: List<Choice>,
    picked: Set<String>,
    max: Int,
    onChange: (Set<String>) -> Unit,
) {
    var all by remember { mutableStateOf(false) }
    val shown = FilterChoices.shown(options, picked, if (all) null else FilterChoices.SHORT_LIST)
    if (shown.isEmpty()) return
    // The API takes at most [max]; past it, a new choice isn't added.
    FilterGroup(title, shown, picked) { next -> if (next.size <= max) onChange(next) }
    if (!all && options.size > FilterChoices.SHORT_LIST) {
        TextButton(onClick = { all = true }) { Text("Show all ${options.size}") }
    }
}

@Composable
private fun TypedGroup(filter: JobFilter, picked: Set<String>, onChange: (Set<String>) -> Unit) {
    var typed by remember { mutableStateOf("") }
    val next = filter.kept(picked.toList() + typed)
    val add = {
        onChange(next)
        typed = ""
    }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (picked.isEmpty()) Text(filter.title, fontWeight = FontWeight.SemiBold)
        else FilterGroup(filter.title, picked.map { Choice(it, it) }, picked, onChange)
        if (picked.size < (filter.max ?: Int.MAX_VALUE)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = typed,
                    onValueChange = { typed = it.take(filter.maxLength) },
                    label = { Text("Type a role") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { if (next.size > picked.size) add() }),
                    modifier = Modifier.weight(1f).testTag("filter-${filter.id}"),
                )
                TextButton(onClick = add, enabled = next.size > picked.size) { Text("Add") }
            }
        }
    }
}

/**
 * Salary as the Jobs page has it: the units the picked job types are paid
 * in, one of the minimum presets, and a maximum to type. Tapping the picked
 * preset turns it off.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SalaryGroup(filter: JobFilter, picked: DeckFilters, onChange: (DeckFilters) -> Unit) {
    val pay = picked.pay(filter)
    val units = filter.unitsFor(picked)
    var chosen by remember { mutableStateOf(pay?.per ?: units.first().value) }
    val unit = units.firstOrNull { it.value == chosen } ?: units.first()
    val here = pay?.takeIf { it.per == unit.value }
    var most by remember(unit.value) { mutableStateOf(here?.max?.toString().orEmpty()) }
    fun change(min: Int?, max: Int?) =
        onChange(picked.withPay(filter, if (min == null && max == null) null else Pay(min, unit.value, max)))
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(filter.title, fontWeight = FontWeight.SemiBold)
        if (units.size > 1) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                units.forEach { option ->
                    FilterChip(selected = unit == option, onClick = { chosen = option.value }, label = { Text(option.label) })
                }
            }
        }
        val presets = unit.options.mapNotNull { it.value.toIntOrNull() }
        // A saved minimum that isn't a preset still shows, to turn off.
        val shown = (presets + listOfNotNull(here?.min)).distinct()
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            shown.forEach { min ->
                FilterChip(
                    selected = min == here?.min,
                    onClick = { change(if (min == here?.min) null else min, here?.max) },
                    label = { Text(Pay(min, unit.value).label) },
                )
            }
        }
        if (filter.maxParam != null) {
            OutlinedTextField(
                value = most,
                onValueChange = { text ->
                    most = text.filter { it in '0'..'9' }.take(8)
                    change(here?.min, most.toIntOrNull()?.takeIf { it in 1..filter.maxAmount })
                },
                label = { Text("Most, in dollars (${unit.label.lowercase()})") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
                modifier = Modifier.fillMaxWidth().testTag("filter-most-pay"),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FilterGroup(title: String, options: List<Choice>, picked: Set<String>, onChange: (Set<String>) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, fontWeight = FontWeight.SemiBold)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            options.forEach { (value, label) ->
                FilterChip(
                    selected = value in picked,
                    onClick = { onChange(if (value in picked) picked - value else picked + value) },
                    label = { Text(label) },
                )
            }
        }
    }
}

@Composable
private fun SwipeableCard(card: JobCard, contract: AppContract, fling: Swipe?, onSwiped: (Swipe) -> Unit) {
    val scope = rememberCoroutineScope()
    val offsetX = remember { Animatable(0f) }
    val offsetY = remember { Animatable(0f) }
    // Set as the card starts to fly out: it leaves once, whichever of a drag, a button or
    // TalkBack's action asked first, and a drag can't stop it halfway.
    var leaving by remember { mutableStateOf(false) }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val width = with(LocalDensity.current) { maxWidth.toPx() }
        val threshold = width * 0.3f

        suspend fun flyOut(direction: Swipe) {
            if (leaving) return
            leaving = true
            val target = if (direction == Swipe.RIGHT) width * 1.5f else -width * 1.5f
            offsetX.animateTo(target, tween(220))
            onSwiped(direction)
        }

        LaunchedEffect(fling) {
            if (fling != null) flyOut(fling)
        }

        Box(
            Modifier
                .fillMaxSize()
                // The emulator tests drag this card (android/CLAUDE.md).
                .testTag("swipe-card")
                // TalkBack can't drag: the same two choices as actions on the card.
                .semantics {
                    customActions = listOf(
                        CustomAccessibilityAction("Add to the auto-apply queue") {
                            scope.launch { flyOut(Swipe.RIGHT) }
                            true
                        },
                        CustomAccessibilityAction("Skip this job") {
                            scope.launch { flyOut(Swipe.LEFT) }
                            true
                        },
                    )
                }
                .graphicsLayer {
                    translationX = offsetX.value
                    translationY = offsetY.value
                    rotationZ = offsetX.value / width * 12f
                }
                .pointerInput(card.id) {
                    var path = emptyList<DragPoint>()
                    detectDragGestures(
                        onDragStart = { path = emptyList() },
                        onDragEnd = {
                            val speed = SwipeGesture.speed(path, SystemClock.uptimeMillis())
                            if (!leaving) scope.launch {
                                val way = SwipeGesture.way(offsetX.value / density, threshold / density, speed)
                                if (way != null) {
                                    flyOut(way)
                                } else {
                                    launch { offsetY.animateTo(0f, spring()) }
                                    offsetX.animateTo(0f, spring())
                                }
                            }
                        },
                        onDragCancel = {
                            if (!leaving) scope.launch {
                                launch { offsetY.animateTo(0f, spring()) }
                                offsetX.animateTo(0f, spring())
                            }
                        },
                    ) { change, drag ->
                        change.consume()
                        val x = (path.lastOrNull()?.x ?: 0f) + drag.x / density
                        path = path.takeLast(19) + DragPoint(x, change.uptimeMillis)
                        if (!leaving) scope.launch {
                            offsetX.snapTo(offsetX.value + drag.x)
                            offsetY.snapTo(offsetY.value + drag.y)
                        }
                    }
                },
        ) {
            JobCardView(card, contract, Modifier.fillMaxSize())
            val lean = (offsetX.value / threshold).coerceIn(-1f, 1f)
            if (abs(lean) > 0.05f) {
                val right = lean > 0
                Text(
                    if (right) "QUEUE" else "SKIP",
                    color = if (right) Brand.Mint else Brand.Skip,
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier
                        .align(if (right) Alignment.TopStart else Alignment.TopEnd)
                        .padding(24.dp)
                        .graphicsLayer { alpha = abs(lean); rotationZ = if (right) -12f else 12f }
                        .border(3.dp, if (right) Brand.Mint else Brand.Skip, RoundedCornerShape(8.dp))
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                )
            }
        }
    }
}

@Composable
fun JobCardView(card: JobCard, contract: AppContract, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    Column(
        modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Brand.Panel)
            .border(1.dp, Brand.Line, RoundedCornerShape(20.dp))
            .padding(20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            CompanyTile(card)
            Spacer(Modifier.width(12.dp))
            Text(
                card.company,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            card.match?.let { MatchBadge(it) }
        }
        Spacer(Modifier.height(16.dp))
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(card.title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Column {
                JobFormat.facts(card, contract = contract).forEach { fact ->
                    Text(fact, color = Brand.Muted, style = MaterialTheme.typography.bodyMedium)
                }
            }
            if (card.highlights.isNotEmpty()) {
                Text("Why It Fits", fontWeight = FontWeight.SemiBold)
                card.highlights.forEach { h ->
                    // Read as one line, "Meets: ..." or "Doesn't meet: ...", not a symbol's name.
                    Row(Modifier.clearAndSetSemantics { contentDescription = "${if (h.met) "Meets" else "Doesn't meet"}: ${h.text}" }) {
                        Text(if (h.met) "✓" else "✗", color = if (h.met) Brand.Mint else Brand.Muted, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.width(8.dp))
                        Text(h.text, color = if (h.met) Brand.Ink else Brand.Muted)
                    }
                }
            }
        }
        if (JobFormat.isWebAddress(card.applyUrl)) {
            OutlinedButton(
                onClick = {
                    try {
                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(card.applyUrl)))
                    } catch (_: ActivityNotFoundException) {
                        // No browser on the phone: nothing to open it with.
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text("View posting") }
        }
    }
}

/** The deck's logos, given by the Swipe screen; none in a preview or test of the card alone. */
val LocalLogos = staticCompositionLocalOf<Logos?> { null }

/**
 * The company's logo, as the server keeps it, on white as the website draws
 * it in both themes; its letter until it loads, or when there is none.
 */
@Composable
private fun CompanyTile(card: JobCard) {
    val logos = LocalLogos.current
    val logo by produceState<ImageBitmap?>(null, card.companyDomain, logos) {
        value = logos?.get(card.companyDomain)
    }
    val image = logo
    if (image != null) {
        Box(
            Modifier
                .size(48.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Color.White)
                .border(1.dp, Brand.Line, RoundedCornerShape(12.dp))
                .padding(4.dp)
                .testTag("company-logo"),
            contentAlignment = Alignment.Center,
        ) {
            Image(image, contentDescription = "${card.company} logo", contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
        }
        return
    }
    // The company's first letter says nothing the name beside it doesn't: TalkBack skips it.
    Box(
        Modifier.size(48.dp).clip(CircleShape).background(Brand.Tint).clearAndSetSemantics {},
        contentAlignment = Alignment.Center,
    ) {
        Text(
            card.company.trim().take(1).uppercase(),
            color = Brand.IndigoDark,
            fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.titleLarge,
        )
    }
}

@Composable
private fun MatchBadge(match: Int) {
    Text(
        "$match% match",
        color = Brand.IndigoDark,
        fontWeight = FontWeight.SemiBold,
        style = MaterialTheme.typography.labelLarge,
        modifier = Modifier.clip(RoundedCornerShape(99.dp)).background(Brand.Tint).padding(horizontal = 10.dp, vertical = 4.dp),
    )
}

@Composable
private fun EmptyDeck(exhausted: Boolean, filtered: Boolean, loadError: String?, onReload: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(24.dp)) {
        Text(
            when {
                loadError != null -> "Couldn't load your matches."
                exhausted && filtered -> "No more matches with these filters."
                exhausted -> "You've seen every match for now."
                else -> "No matches loaded."
            },
            style = MaterialTheme.typography.titleMedium,
        )
        // Why the last load failed stays here after its snackbar has gone, until a load works.
        Text(
            loadError ?: "New postings come in as your server scrapes job boards.",
            color = Brand.Muted,
            textAlign = TextAlign.Center,
        )
        Button(onClick = onReload, colors = brandButtonColors()) {
            Icon(Icons.Filled.Refresh, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text("Check again")
        }
    }
}
