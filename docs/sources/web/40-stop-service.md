# Stop-Service (Microsoft.PowerShell.Management)

Source: https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/stop-service?view=powershell-7.6
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Stop-Service

Module:

Microsoft.PowerShell.Management Module

Stops one or more running services.

## Syntax

### InputObject (Default)

```
Stop-Service
    [-InputObject] <ServiceController[]>
    [-Force]
    [-NoWait]
    [-PassThru]
    [-Include <String[]>]
    [-Exclude <String[]>]
    [-WhatIf]
    [-Confirm]
    [<CommonParameters>]
```

### Default

```
Stop-Service
    [-Name] <String[]>
    [-Force]
    [-NoWait]
    [-PassThru]
    [-Include <String[]>]
    [-Exclude <String[]>]
    [-WhatIf]
    [-Confirm]
    [<CommonParameters>]
```

### DisplayName

```
Stop-Service
    -DisplayName <String[]>
    [-Force]
    [-NoWait]
    [-PassThru]
    [-Include <String[]>]
    [-Exclude <String[]>]
    [-WhatIf]
    [-Confirm]
    [<CommonParameters>]
```

## Description

This cmdlet is only available on the Windows platform.

The Stop-Service cmdlet sends a stop message to the Windows Service Controller for each of the
specified services. You can specify the services by their service names or display names, or you can
use the InputObject parameter to pass a service object that represents the service that you want
to stop.

## Examples

### Example 1: Stop a service on the local computer

```
Stop-Service -Name "sysmonlog"
```

This command stops the Performance Logs and Alerts (SysmonLog) service on the local computer.

### Example 2: Stop a service by using the display name

```
Get-Service -DisplayName "telnet" | Stop-Service
```

This command stops the Telnet service on the local computer. The command uses Get-Service to get
an object that represents the Telnet service. The pipeline operator (|) pipes the object to
Stop-Service, which stops the service.

### Example 3: Stop a service that has dependent services

```
Get-Service -Name "iisadmin" | Format-List -Property Name, DependentServices
Stop-Service -Name "iisadmin" -Force -Confirm
```

This example stops the IISAdmin service on the local computer. Because stopping this service also
stops the services that depend on the IISAdmin service, it is best to precede Stop-Service with a
command that lists the services that depend on the IISAdmin service.

The first command lists the services that depend on IISAdmin. It uses Get-Service to get an object
that represents the IISAdmin service. The pipeline operator (|) passes the result to the
Format-List cmdlet. The command uses the Property parameter of Format-List to list only the
Name and DependentServices properties of the service.

The second command stops the IISAdmin service. The Force parameter is required to stop a service
that has dependent services. The command uses the Confirm parameter to request confirmation from
the user before it stops each service.

## Parameters

### -Confirm

Prompts you for confirmation before running the cmdlet.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | False |

Supports wildcards: | False |

DontShow: | False |

Aliases: | cf |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -DisplayName

Specifies the display names of the services to stop.
Wildcard characters are permitted.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | True |

DontShow: | False |

#### Parameter sets

DisplayName

Position: | Named |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Exclude

Specifies services that this cmdlet omits. The value of this parameter qualifies the Name
parameter. Enter a name element or pattern, such as s*. Wildcard characters are permitted.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | True |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Force

Forces the cmdlet to stop a service even if that service has dependent services.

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

### -Include

Specifies services that this cmdlet stops. The value of this parameter qualifies the Name
parameter. Enter a name element or pattern, such as s*. Wildcard characters are permitted.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | True |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -InputObject

Specifies ServiceController objects that represent the services to stop. Enter a variable that
contains the objects, or type a command or expression that gets the objects.

#### Parameter properties

Type: |
ServiceController[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

InputObject

Position: | 0 |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Name

Specifies the service names of the services to stop. Wildcard characters are permitted.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | True |

DontShow: | False |

Aliases: | ServiceName |

#### Parameter sets

Default

Position: | 0 |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -NoWait

Indicates that this cmdlet uses the no wait option.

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

### -PassThru

Returns an object that represents the service. By default, this cmdlet does not generate any output.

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

### -WhatIf

Shows what would happen if the cmdlet runs. The cmdlet is not run.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | False |

Supports wildcards: | False |

DontShow: | False |

Aliases: | wi |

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

## Inputs

### ServiceController

You can pipe a service object to this cmdlet.

### String

You can pipe a string that contains the name of a service to this cmdlet.

## Outputs

### None

By default, this cmdlet returns no output.

### ServiceController

When you use the PassThru parameter, this cmdlet returns a ServiceController object
representing the service.

## Notes

PowerShell includes the following aliases for Stop-Service:

- Windows:

- spsv

This cmdlet is only available on Windows platforms.

Stop-Service can control services only when the current user has permission to do this. If a
command does not work correctly, you might not have the required permissions.

To find the service names and display names of the services on your system, type Get-Service. The
service names appear in the Name column and the display names appear in the DisplayName
column.

Beginning in PowerShell 6.0, the command no longer includes the ComputerName parameter. To use
this command on a remote computer, use the Invoke-Command to target a remote system.

## Related Links

- Invoke-Command

- Get-Service

- New-Service

- Restart-Service

- Resume-Service

- Set-Service

- Start-Service

- Suspend-Service

- Remove-Service

Collaborate with us on GitHub

The source for this content can be found on GitHub, where you can also create and review issues and pull requests. For more information, see our contributor guide.

PowerShell

Open a documentation issue

Provide product feedback

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
