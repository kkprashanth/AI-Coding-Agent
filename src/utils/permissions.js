"use strict";
/**
 * Permission System
 * Handles storage and verification of permissions for tool execution
 */
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermissionType = void 0;
exports.initializePermissions = initializePermissions;
exports.hasPermission = hasPermission;
exports.requestPermissionAndWait = requestPermissionAndWait;
exports.resolvePermissionRequest = resolvePermissionRequest;
exports.grantPermission = grantPermission;
exports.revokePermission = revokePermission;
exports.getAllPermissions = getAllPermissions;
exports.savePermissionsToFile = savePermissionsToFile;
exports.loadPermissionsFromFile = loadPermissionsFromFile;
var fs = __importStar(require("fs"));
var path = __importStar(require("path"));
var logger_1 = require("./logger");
/**
 * Types of permissions that can be granted
 */
var PermissionType;
(function (PermissionType) {
    PermissionType["FileSystem"] = "file_system";
    PermissionType["ShellCommand"] = "shell_command";
    PermissionType["NetworkAccess"] = "network_access";
    PermissionType["Embedding"] = "embedding";
})(PermissionType || (exports.PermissionType = PermissionType = {}));
// In-memory permission store for current session
var sessionPermissions = {
    tools: {},
};
// Map to store pending permission requests
var pendingPermissions = new Map();
// Function to import dynamically to avoid circular dependencies
var importPrompt = function () { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, Promise.resolve().then(function () { return __importStar(require('./prompt.js')); })];
            case 1: return [2 /*return*/, _a.sent()];
        }
    });
}); };
/**
 * Initialize the permission system
 */
function initializePermissions() {
    sessionPermissions = {
        tools: {},
    };
    logger_1.logger.logAction('Permissions System', { status: 'Initialized' });
}
/**
 * Check if a tool has been granted a specific permission
 *
 * @param toolName Name of the tool requesting permission
 * @param permissionType Type of permission being requested
 * @param scope Optional scope for the permission (e.g. directory path)
 * @returns Whether permission has been granted
 */
function hasPermission(toolName, permissionType, scope) {
    // Check if tool has any permissions
    if (!sessionPermissions.tools[toolName]) {
        return false;
    }
    // Find matching permission
    var permissions = sessionPermissions.tools[toolName];
    // First check for exact match with scope
    if (scope) {
        var exactMatch = permissions.find(function (p) { return p.type === permissionType && p.granted && p.scope === scope; });
        if (exactMatch) {
            return true;
        }
        // For FileSystem permissions, check if a parent directory has permission
        if (permissionType === PermissionType.FileSystem) {
            var parentDirPermission = permissions.find(function (p) { return p.type === permissionType && p.granted && p.scope && scope.startsWith(p.scope); });
            if (parentDirPermission) {
                return true;
            }
        }
    }
    // Check for global permission of this type (no scope)
    return permissions.some(function (p) { return p.type === permissionType && p.granted && !p.scope; });
}
/**
 * Request permission and wait for the user's response
 * Returns a promise that resolves when permission is granted or denied
 *
 * @param toolName Name of the tool requesting permission
 * @param permissionType Type of permission being requested
 * @param scope Optional scope for the permission
 * @param reason Optional reason for the permission request
 * @returns Promise resolving to boolean indicating if permission was granted
 */
function requestPermissionAndWait(toolName, permissionType, scope, reason) {
    return __awaiter(this, void 0, void 0, function () {
        var requestId, permissionPromise;
        return __generator(this, function (_a) {
            // If permission is already granted, return immediately
            if (hasPermission(toolName, permissionType, scope)) {
                logger_1.logger.logAction('Permission Check', {
                    tool: toolName,
                    type: permissionType,
                    scope: scope || 'global',
                    result: 'Already granted',
                });
                return [2 /*return*/, true];
            }
            requestId = "".concat(toolName, ":").concat(permissionType, ":").concat(scope || '*', "-").concat(Date.now());
            permissionPromise = new Promise(function (resolve, reject) {
                // Store the resolvers in the pendingPermissions map
                pendingPermissions.set(requestId, {
                    resolve: resolve,
                    reject: reject,
                    toolName: toolName,
                    permissionType: permissionType,
                    scope: scope,
                });
                // Log that permission is being requested
                logger_1.logger.logAction('Permission Request', {
                    requestId: requestId,
                    tool: toolName,
                    type: permissionType,
                    scope: scope || 'global',
                    status: 'Pending user confirmation',
                });
                // Trigger the UI prompt
                showPermissionPrompt(requestId, toolName, permissionType, scope, reason).catch(function (err) {
                    logger_1.logger.logError(err, 'Failed to show permission prompt');
                    reject('Failed to show permission prompt');
                });
            });
            // Return the promise that will resolve when permission is granted or denied
            return [2 /*return*/, permissionPromise];
        });
    });
}
/**
 * Show the permission prompt to the user
 * @param requestId The unique ID for this permission request
 * @param toolName The name of the tool
 * @param permissionType The type of permission
 * @param scope The scope of the permission
 * @param reason The reason for the permission request
 */
function showPermissionPrompt(requestId, toolName, permissionType, scope, reason) {
    return __awaiter(this, void 0, void 0, function () {
        var prompt_1, result, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    _a.trys.push([0, 3, , 4]);
                    return [4 /*yield*/, importPrompt()];
                case 1:
                    prompt_1 = _a.sent();
                    return [4 /*yield*/, prompt_1.requestPermission(toolName, permissionType, scope, reason, requestId)];
                case 2:
                    result = _a.sent();
                    return [3 /*break*/, 4];
                case 3:
                    error_1 = _a.sent();
                    logger_1.logger.logError(error_1, 'Error showing permission prompt');
                    // If showing the prompt fails, deny the permission
                    resolvePermissionRequest(requestId, false);
                    return [3 /*break*/, 4];
                case 4: return [2 /*return*/];
            }
        });
    });
}
/**
 * Resolve a pending permission request
 * This should be called when the user responds to a permission prompt
 *
 * @param requestId The ID of the permission request to resolve
 * @param granted Whether permission was granted
 */
function resolvePermissionRequest(requestId, granted) {
    var pendingRequest = pendingPermissions.get(requestId);
    if (pendingRequest) {
        var toolName = pendingRequest.toolName, permissionType = pendingRequest.permissionType, scope = pendingRequest.scope, resolve = pendingRequest.resolve;
        if (granted) {
            // Grant the permission in the permission store
            grantPermission(toolName, permissionType, scope);
        }
        // Resolve the pending promise
        resolve(granted);
        // Remove the pending request
        pendingPermissions.delete(requestId);
        logger_1.logger.logAction('Permission Request Resolved', {
            requestId: requestId,
            granted: granted,
        });
    }
}
/**
 * Grant permission for a specific tool
 *
 * @param toolName Name of the tool receiving permission
 * @param permissionType Type of permission to grant
 * @param scope Optional scope for the permission
 */
function grantPermission(toolName, permissionType, scope) {
    // Initialize tool permissions if needed
    if (!sessionPermissions.tools[toolName]) {
        sessionPermissions.tools[toolName] = [];
    }
    // Create permission object
    var permission = {
        type: permissionType,
        granted: true,
        scope: scope,
        timestamp: Date.now(),
    };
    // Add to permissions array
    sessionPermissions.tools[toolName].push(permission);
    logger_1.logger.logAction('Permission Granted', {
        tool: toolName,
        type: permissionType,
        scope: scope || 'global',
    });
}
/**
 * Revoke permission for a specific tool
 *
 * @param toolName Name of the tool
 * @param permissionType Type of permission to revoke
 * @param scope Optional scope for the permission
 */
function revokePermission(toolName, permissionType, scope) {
    // Check if tool has any permissions
    if (!sessionPermissions.tools[toolName]) {
        return;
    }
    // Find matching permissions and revoke them
    var permissions = sessionPermissions.tools[toolName];
    sessionPermissions.tools[toolName] = permissions.map(function (p) {
        if (p.type === permissionType && (scope ? p.scope === scope : true)) {
            return __assign(__assign({}, p), { granted: false });
        }
        return p;
    });
    logger_1.logger.logAction('Permission Revoked', {
        tool: toolName,
        type: permissionType,
        scope: scope || 'global',
    });
}
/**
 * Get all permissions for the current session
 */
function getAllPermissions() {
    return sessionPermissions;
}
/**
 * Save current session permissions to a config file
 */
function savePermissionsToFile(filePath) {
    try {
        // Create directory if it doesn't exist
        var dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            try {
                fs.mkdirSync(dir, { recursive: true });
            }
            catch (dirError) {
                logger_1.logger.logError(dirError, "Failed to create directory for permissions: ".concat(dir));
                return; // Exit early if we can't create the directory
            }
        }
        // Check if directory is writable
        try {
            fs.accessSync(dir, fs.constants.W_OK);
        }
        catch (accessError) {
            logger_1.logger.logError(accessError, "Directory not writable: ".concat(dir));
            return; // Exit early if directory is not writable
        }
        // Write the permissions file
        fs.writeFileSync(filePath, JSON.stringify(sessionPermissions, null, 2), 'utf8');
        logger_1.logger.logAction('Permissions Saved', { path: filePath });
    }
    catch (error) {
        logger_1.logger.logError(error, "Failed to save permissions to ".concat(filePath));
        // Don't throw, just log the error
    }
}
/**
 * Load permissions from a config file
 */
function loadPermissionsFromFile(filePath) {
    try {
        if (!fs.existsSync(filePath)) {
            return false;
        }
        var data = fs.readFileSync(filePath, 'utf8');
        sessionPermissions = JSON.parse(data);
        logger_1.logger.logAction('Permissions Loaded', { path: filePath });
        return true;
    }
    catch (error) {
        logger_1.logger.logError(error, "Failed to load permissions from ".concat(filePath));
        return false;
    }
}
