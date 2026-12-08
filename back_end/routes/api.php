<?php

use Illuminate\Support\Facades\Route;

// Routes are added step by step (P05 and following).
Route::get('ping', fn () => response()->json(['status' => 'ok']));
