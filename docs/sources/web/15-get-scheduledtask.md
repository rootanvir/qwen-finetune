# Get-ScheduledTask (ScheduledTasks)

Source: https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/get-scheduledtask?view=windowsserver2025-ps
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Get-ScheduledTask

Module:

ScheduledTasks Module

Gets the task definition object of a scheduled task that is registered on the local computer.

## Syntax

### Default (Default)

```
Get-ScheduledTask
    [[-TaskName] <String[]>]
    [[-TaskPath] <String[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

## Description

The Get-ScheduledTask cmdlet gets the task definition object of a scheduled task that is
registered on a computer.

## Examples

### Example 1: Get a scheduled task definition object

```
Get-ScheduledTask -TaskName "SystemScan"
```

```
TaskPath                          TaskName                        State
--------                          --------                        --------
\                                 SystemScan                      Ready
```

This command gets the definition object of the SystemScan scheduled task in the root folder.

### Example 2: Get an array of scheduled task definition objects

```
Get-ScheduledTask -TaskPath "\UpdateTasks\*"
```

```
TaskPath                          TaskName                        State
--------                          --------                        --------
\UpdateTasks                      UpdateApps                      Ready
\UpdateTasks                      UpdateDrivers                   Ready
\UpdateTasks                      UpdateOS                        Disabled
\UpdateTasks                      UpdateSignatures                Running
```

This command gets an array of task definitions objects from the UpdateTasks folder.

### Example 3: Get an array of scheduled task definition objects in multiple paths

```
Get-ScheduledTask -TaskPath "\Microsoft\Windows\Work Folders\","\Microsoft\Windows\Workplace Join\"
```

```
TaskPath                                       TaskName                          State
--------                                       --------                          -----
\Microsoft\Windows\Work Folders\               Work Folders Logon Synchroniza... Ready
\Microsoft\Windows\Work Folders\               Work Folders Maintenance Work     Ready
\Microsoft\Windows\Workplace Join\             Automatic-Device-Join             Disabled
\Microsoft\Windows\Workplace Join\             Device-Sync                       Disabled
\Microsoft\Windows\Workplace Join\             Recovery-Check                    Disabled
```

This command gets task definition objects from multiple task paths

## Parameters

### -AsJob

Runs the cmdlet as a background job. Use this parameter to run commands that take a long time to complete.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -CimSession

Runs the cmdlet in a remote session or on a remote computer.
Enter a computer name or a session object, such as the output of a New-CimSession or Get-CimSession cmdlet.
The default is the current session on the local computer.

#### Parameter properties

Type: |
CimSession[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | Session |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -TaskName

Specifies an array of one or more names of a scheduled task. You can use "*" for a wildcard character query.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | 0 |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -TaskPath

Specifies an array of one or more paths for scheduled tasks in Task Scheduler namespace. You can use "*" for a wildcard character query.
You can use \* for the root folder. To specify a full TaskPath you need to include the leading and trailing \.
If you do not specify a path, the cmdlet uses the root folder.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | 1 |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -ThrottleLimit

Specifies the maximum number of concurrent operations that can be established to run the cmdlet.
If this parameter is omitted or a value of 0 is entered, then Windows PowerShell calculates an optimum throttle limit for the cmdlet based on the number of CIM cmdlets that are running on the computer.
The throttle limit applies only to the current cmdlet, not to the session or to the computer.

#### Parameter properties

Type: | Int32
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### CommonParameters

This cmdlet supports the common parameters: -Debug, -ErrorAction, -ErrorVariable,
-InformationAction, -InformationVariable, -OutBuffer, -OutVariable, -PipelineVariable,
-ProgressAction, -Verbose, -WarningAction, and -WarningVariable. For more information, see
about_CommonParameters.

## Outputs

### CimInstance

## Related Links

- Disable-ScheduledTask

- Enable-ScheduledTask

- Export-ScheduledTask

- New-ScheduledTask

- Register-ScheduledTask

- Set-ScheduledTask

- Start-ScheduledTask

- Stop-ScheduledTask

- Unregister-ScheduledTask

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
